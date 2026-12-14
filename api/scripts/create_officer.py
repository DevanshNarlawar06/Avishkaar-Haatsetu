"""Create a ministry officer, or turn an existing account into one.

Officers can see artisans' identity documents and approve their verification,
so nobody can sign themselves up as one. An administrator runs this against the
database the API uses (it reads DATABASE_URL from the environment or api/.env):

    python scripts/create_officer.py --phone +919999900000 --name "Asha Rao"

The officer then signs in to the console at /console with that phone number.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--phone", required=True, help="E.164, e.g. +919999900000")
    parser.add_argument("--name", required=True)
    parser.add_argument(
        "--promote",
        action="store_true",
        help="Allow turning an existing non-officer account into an officer",
    )
    args = parser.parse_args()

    if not re.fullmatch(r"\+\d{10,14}", args.phone):
        sys.exit("Phone must look like +919999900000")

    from sqlmodel import Session, select

    import app.models  # noqa: F401
    from app.db.session import engine
    from app.models.artisan import Role, User

    with Session(engine) as session:
        user = session.exec(select(User).where(User.phone == args.phone)).first()
        if user is None:
            user = User(phone=args.phone, name=args.name, role=Role.OFFICER)
            action = "created"
        elif user.role == Role.OFFICER:
            user.name = args.name
            action = "already an officer; name updated"
        elif args.promote:
            action = f"promoted from {user.role}"
            user.role = Role.OFFICER
            user.name = args.name
        else:
            sys.exit(
                f"{args.phone} is already a {user.role} account. "
                "Use --promote if you really mean to make it an officer."
            )
        session.add(user)
        session.commit()
        print(f"Officer {args.name} ({args.phone}): {action}")


if __name__ == "__main__":
    main()
