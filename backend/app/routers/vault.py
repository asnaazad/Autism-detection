"""
Vault router for saving and retrieving encrypted reports.
Documents are encrypted server-side with the system secret key.
"""
from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel
from typing import Optional
from app.routers.auth import get_current_user
from app.models.user import UserModel
from app.models.user import VaultModel
from app.utils.crypto import encrypt_data, decrypt_data

router = APIRouter()


class SaveReportRequest(BaseModel):
    content: str          # raw base64 PDF content (unencrypted)
    filename: str
    child_name: str = ""  # child's name for the report


class ReportListItem(BaseModel):
    id: str
    filename: str
    child_name: str
    created_at: str


class ReportResponse(BaseModel):
    id: str
    content: str          # decrypted base64 PDF content
    filename: str
    child_name: str


@router.post("/save")
async def save_report(
    request: SaveReportRequest,
    current_user: dict = Depends(get_current_user)
):
    """Save report to vault. Server encrypts with system key before storing."""
    email = current_user["email"]
    
    # Encrypt content server-side with system secret key
    encrypted_content = encrypt_data(request.content)
    
    # Save to vault
    report_id = VaultModel.save_report(
        email=email,
        filename=request.filename,
        encrypted_content=encrypted_content,
        child_name=request.child_name
    )
    
    return {"message": "Report saved successfully", "report_id": report_id}


@router.get("/list")
async def list_reports(current_user: dict = Depends(get_current_user)):
    """List all reports for current user."""
    email = current_user["email"]
    reports = VaultModel.list_user_reports(email)
    
    return {
        "reports": [
            {
                "id": str(r["_id"]),
                "filename": r["filename"],
                "child_name": r.get("child_name", ""),
                "created_at": r["created_at"].isoformat() + "Z"
            }
            for r in reports
        ]
    }


@router.get("/get/{report_id}")
async def get_report(
    report_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific report by ID. Server decrypts before returning."""
    email = current_user["email"]
    try:
        report = VaultModel.get_report(report_id, email)
        
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Decrypt content server-side
        decrypted_content = decrypt_data(report["encrypted_content"])
        
        return ReportResponse(
            id=report["id"],
            content=decrypted_content,
            filename=report["filename"],
            child_name=report.get("child_name", "")
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving report: {str(e)}")


@router.delete("/delete/{report_id}")
async def delete_report(
    report_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete a specific report by ID."""
    email = current_user["email"]
    try:
        success = VaultModel.delete_report(report_id, email)
        if not success:
            raise HTTPException(status_code=404, detail="Report not found or not owned by user")
        return {"message": "Report deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting report: {str(e)}")
