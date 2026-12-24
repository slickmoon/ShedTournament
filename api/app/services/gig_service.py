from datetime import date

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..base import Gig


class GigService:
    @staticmethod
    def list_gigs(db: Session, upcoming_only: bool = True) -> list[Gig]:
        query = db.query(Gig)
        if upcoming_only:
            query = query.filter(func.coalesce(Gig.end_date, Gig.start_date) >= date.today())
        return query.order_by(Gig.start_date.asc(), Gig.id.asc()).all()

    @staticmethod
    def create_gig(db: Session, values: dict) -> Gig:
        gig = Gig(**values)
        db.add(gig)
        db.commit()
        db.refresh(gig)
        return gig

    @staticmethod
    def delete_gig(db: Session, gig_id: int) -> Gig | None:
        gig = db.query(Gig).filter(Gig.id == gig_id).first()
        if gig is None:
            return None
        db.delete(gig)
        db.commit()
        return gig