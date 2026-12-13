// Haath-Katha marketing kit: voice note + up to 3 photos -> listing, studio photos, story, captions,
// reel plan and a fair price; then posts that go out only after the artisan says yes.
//
// Live mode calls the API from docs/backend-strategy.md §5 (POST /kits, GET /jobs/{id}, GET /kits/{id},
// POST /posts, /posts/{id}/approve, /confirm-shared). Until those endpoints are deployed (404/405), the
// same kit is built from today's endpoints (listing, enhance, pricing) plus on-phone templates, and
// kit.source says which one was used ("api" or "standin"). Demo mode always uses the stand-in.
window.Kits = (function () {
  const STEPS = ["listen", "studio", "story", "price", "reel", "passport"];
  const CHANNELS = ["page", "whatsapp_status", "whatsapp_chat", "instagram", "facebook"];
  const notDeployed = (e) => e && (e.status === 404 || e.status === 405 || e.status === 501);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const rupee = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");

  // ------------------------------------------------------------ make a kit
  // opts: {live, wav, photos[], lang, clientId, sampleListing, maker:{name, place}, onSteps(steps), onNote(text)}
  async function make(opts) {
    if (opts.live && opts.wav) {                        // a sample voice note has no audio to send
      try {
        return await fromApi(opts);
      } catch (e) {
        if (!notDeployed(e)) opts.onNote && opts.onNote(e.message);
      }
    }
    return standin(opts);
  }

  async function fromApi(o) {
    const started = await Api.createKit({ wav: o.wav, photos: o.photos, clientId: o.clientId, language: o.lang });
    const kitId = (started.kit && started.kit.id) || started.kit_id || started.id;
    const jobId = (started.job && started.job.id) || started.job_id || (started.kit && started.kit.job_id);
    if (jobId && !(started.kit && started.kit.status === "ready")) {
      const t0 = Date.now();
      for (;;) {
        const job = await Api.getJob(jobId);
        if (Array.isArray(job.steps)) o.onSteps(job.steps.map((s) => ({ key: s.key === "upload" ? "listen" : s.key, state: s.state })));
        const st = String(job.status || "").toLowerCase();
        if (["done", "succeeded", "success", "completed"].includes(st)) break;
        if (["failed", "error"].includes(st)) throw new Error(job.error || "kit job failed");
        if (Date.now() - t0 > 240000) throw new Error("kit job timed out");
        await wait(2000);
      }
    }
    const kit = normalize(await Api.getKit(kitId), o);
    kit.source = "api";
    return kit;
  }

  // Map whatever the API returns onto the shape the screens use. Field names follow §3.1 and §4.
  function normalize(r, o) {
    const k = r.kit || r;
    const pr = k.product || {};
    const listing = Object.assign({
      title_en: pr.title_en, title_hi: pr.title_hi, description_en: pr.description_en, description_hi: pr.description_hi,
      category: pr.category, technique: pr.technique, materials: pr.material ? [pr.material] : [],
      estimated_hours: pr.hours_of_work, material_cost: pr.material_cost, transcript: k.transcript,
    }, k.listing || {});
    const caps = {};
    const rawCaps = k.captions || {};
    const put = (ch, v) => { caps[ch] = typeof v === "string" ? { text: v, hashtags: [] } : { text: v.text || v.caption || "", hashtags: v.hashtags || [] }; };
    if (Array.isArray(rawCaps)) rawCaps.forEach((c) => put(c.channel, c));
    else Object.keys(rawCaps).forEach((ch) => put(ch, rawCaps[ch]));
    const spec = k.reel_spec || k.reel || {};
    const images = (k.studio_images || k.images || k.image_urls || []).map((x) => (typeof x === "string" ? x : x.url)).filter(Boolean);
    if (k.post_image_url && !images.includes(k.post_image_url)) images.unshift(k.post_image_url);
    const priceBand = pr.price_floor != null ? { floor: pr.price_floor, p10: pr.price_p10, p50: pr.price_p50, p90: pr.price_p90, price: pr.price } : null;
    return {
      id: k.id || k.kit_id, productId: k.product_id || pr.id || null, listing,
      story: { en: k.story_en || "", hi: k.story_hi || "", local: k.story_local || "" },
      captions: caps,
      reel: { url: k.reel_url || spec.url || null, shots: spec.shots || [], lines: spec.lines || [], script: spec.voice_over || spec.voiceover_script || spec.script || (spec.lines || []).join(" "), end: spec.end_card || "" },
      images: images.length ? images : o.photos.slice(),
      before: o.photos.slice(),
      pricing: k.price || k.pricing || priceBand,
      passport: k.passport || null, hasPassport: !!k.has_passport,
      covered: k.prompts_covered || [],
    };
  }

  async function standin(o) {
    const steps = STEPS.map((key) => ({ key, state: "pending" }));
    const tick = async (key, ms) => {
      steps.forEach((s) => { if (s.key === key) s.state = "running"; });
      o.onSteps(steps.map((s) => Object.assign({}, s)));
      await wait(ms);
    };
    const done = (key) => { steps.forEach((s) => { if (s.key === key) s.state = "done"; }); o.onSteps(steps.map((s) => Object.assign({}, s))); };
    const kit = { id: null, productId: null, source: "standin", before: o.photos.slice(), covered: [], passport: null, lifestyle: null };

    // 1. listen: voice note -> listing (live: today's /listings/generate)
    await tick("listen", o.live ? 0 : 900);
    let listing = null;
    if (o.live && o.wav) {
      try { listing = (await Api.generateListing(o.wav, o.lang)).listing; }
      catch (e) { o.onNote && o.onNote(e.message); }
    }
    kit.listing = Object.assign({}, listing || o.sampleListing);
    done("listen");

    // 2. studio: each photo cleaned up (a known demo product uses its prepared shots)
    await tick("studio", o.live ? 0 : 900);
    const show = await DEMO.matchShowcase(o.photos[0]);
    if (show) {
      if (!o.wav) kit.listing = Object.assign({}, show.listing);
      kit.images = [show.studio].concat(await Promise.all(o.photos.slice(1).map((p) => Studio.enhance(p))));
      kit.lifestyle = show.model;
      kit.studioMethod = "generative";
    } else {
      kit.images = [];
      for (const p of o.photos) {
        let out = null;
        if (o.live) {
          try { const r = await Api.enhance(p, kit.listing.title_en); out = r.enhanced_url || r.original_url; kit.studioMethod = r.method; }
          catch (e) { o.onNote && o.onNote(e.message); }
        }
        kit.images.push(out || await Studio.enhance(p));
      }
      kit.studioMethod = kit.studioMethod || "on-device";
    }
    done("studio");

    // 3. story + captions (templates until the kit generator is deployed)
    await tick("story", 700);
    kit.story = storyOf(kit.listing, o.maker);
    kit.captions = captionsOf(kit.listing, o.maker, o.lang);
    kit.covered = coveredOf(kit.listing);
    done("story");

    // 4. price: same floor rule as the server; the live band comes from /pricing/suggest on the price screen
    await tick("price", 400);
    const l = kit.listing;
    kit.pricing = DEMO.priceOf(l.category, l.estimated_hours || 8, l.material_cost || 200);
    done("price");

    // 5. reel plan: ≤20 s across the photos; the MP4 itself is rendered by the server (ffmpeg)
    await tick("reel", 600);
    kit.reel = reelOf(kit.listing, kit.images.length, o.maker, kit.pricing, o.lang);
    done("reel");

    // 6. passport is issued when she approves the post
    await tick("passport", 300);
    done("passport");
    return kit;
  }

  function storyOf(l, m) {
    const who = m.name, where = m.place ? " (" + m.place + ")" : "";
    const hrs = l.estimated_hours ? Math.round(l.estimated_hours) : null;
    const en = (`${who}${where} made this ${String(l.technique || l.title_en || "piece").toLowerCase()} by hand` +
      `${(l.materials || []).length ? ", using " + l.materials.join(" and ") : ""}.` +
      `${hrs ? ` It took about ${hrs} hours of work.` : ""} ${firstSentence(l.description_en)}`).trim();
    const hi = (`${who} ने यह ${l.title_hi || "सामान"} अपने हाथों से बनाया है।` +
      `${hrs ? ` इसमें लगभग ${hrs} घंटे की मेहनत लगी।` : ""} ${firstSentence(l.description_hi)}`).trim();
    return { en, hi, local: l.detected_language && !["en", "hi"].includes(l.detected_language) ? (l.transcript || "") : "" };
  }

  const firstSentence = (s) => { const m = String(s || "").match(/^[^.।!?]+[.।!?]/); return m ? m[0] : String(s || ""); };
  const tagify = (tags) => (tags || []).slice(0, 6).map((x) => "#" + String(x).replace(/[^\p{L}\p{N}]+/gu, ""));

  function captionsOf(l, m, lang) {
    const hi = lang === "hi";
    const title = hi ? l.title_hi : l.title_en;
    const tags = tagify(l.tags).concat(["#HaathKatha", "#Handmade"]);
    const by = hi ? `— ${m.name} के हाथों से` : `— handmade by ${m.name}`;
    return {
      page: { text: hi ? l.description_hi : l.description_en, hashtags: [] },
      whatsapp_status: { text: `${title} ${by}. ${hi ? "पूछने के लिए लिंक खोलें 👇" : "Open the link to ask 👇"}`, hashtags: [] },
      whatsapp_chat: { text: `${title}\n${firstSentence(hi ? l.description_hi : l.description_en)}`, hashtags: [] },
      instagram: { text: `${title} ${by}.\n${firstSentence(hi ? l.description_hi : l.description_en)}`, hashtags: tags },
      facebook: { text: `${title} ${by}${m.place ? ", " + m.place : ""}.\n${firstSentence(hi ? l.description_hi : l.description_en)}`, hashtags: tags.slice(0, 3) },
    };
  }

  // Which of "what / how / how long / what's special" the voice note covered (drives the ticks).
  const coveredOf = (l) => [
    l.title_en && "what", l.technique && "how", l.estimated_hours && "how_long", (l.tags || []).length > 2 && "special",
  ].filter(Boolean);

  function reelOf(l, n, m, pricing, lang) {
    const count = Math.max(1, n);
    const per = Math.min(5, Math.floor(16 / count));
    const words = (lang === "hi" ? [l.title_hi, l.technique] : [l.title_en, l.technique, (l.materials || []).join(" · ")]).filter(Boolean);
    const shots = Array.from({ length: count }, (_, i) => ({ photo: i, seconds: per, text: words[i % words.length] || "" }));
    return {
      url: null, shots,
      script: firstSentence(l.description_hi || l.description_en),
      end: `${m.name}${m.place ? " · " + m.place : ""} · ${rupee(pricing.p50)}`,
    };
  }

  // ------------------------------------------------------------ posts (approval gate)
  // Every outward action is a post; it moves awaiting_approval -> approved only when she taps Yes.
  async function createPosts(kit, channels, price) {
    if (kit.source === "api") {
      // the price lives on the kit's product; the server re-checks the floor at approve
      if (price) { try { await Api.updateKit(kit.id, { price }); } catch (e) { if (e.status === 422 || e.status === 409) throw e; } }
      const r = await Api.createPosts({ kit_id: kit.id, channels, approve: false });
      const list = Array.isArray(r) ? r : (r.posts || []);
      return list.map((p) => ({ id: p.id, channel: p.channel, state: p.state || "awaiting_approval", short_code: p.short_code || null, link: p.link || p.short_url || null, caption: p.caption || null, payload: p.share_payload || null }));
    }
    return channels.map((ch, i) => ({ id: "local-" + Date.now().toString(36) + i, channel: ch, state: "awaiting_approval", short_code: null, link: null }));
  }

  // The floor is checked here AND by the server at approve and publish time.
  async function approve(kit, posts, price, floor) {
    if (price < floor) { const e = new Error("below-floor"); e.code = "below_floor"; throw e; }
    for (const p of posts) {
      if (kit.source === "api") {
        const r = await Api.approvePost(p.id);
        p.state = (r && r.state) || "approved";
        if (r && (r.link || r.short_url)) p.link = r.link || r.short_url;
        if (r && r.share_payload) p.payload = r.share_payload;
      } else {
        p.state = "approved";
      }
      if (p.channel === "page" && kit.source !== "api") p.state = "published";   // the maker page is an internal publish
    }
    return posts;
  }

  async function reject(kit, posts) {
    for (const p of posts) {
      if (kit.source === "api") { try { await Api.rejectPost(p.id); } catch (e) { /* stays a draft */ } }
      p.state = "rejected";
    }
  }

  async function confirmShared(kit, post) {
    if (kit.source === "api") { try { await Api.confirmShared(post.id); } catch (e) { /* retried next open */ } }
    post.state = "published";
  }

  // Android share sheet target per channel (WhatsApp Status and Instagram have no posting API).
  const PACKAGE = { whatsapp_status: "com.whatsapp", whatsapp_chat: "com.whatsapp", instagram: "com.instagram.android", facebook: "com.facebook.katana" };

  return { STEPS, CHANNELS, PACKAGE, make, createPosts, approve, reject, confirmShared, notDeployed };
})();
