import React, { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import apiClient from '../api/client'
import '../App.css'

interface Report {
  id: string
  filename: string
  child_name: string
  created_at: string
}

const HistoryPage: React.FC = () => {
  const { user, token } = useAuth()
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Preview State
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewFilename, setPreviewFilename] = useState('')

  useEffect(() => {
    if (user && token) {
      loadReports()
    }
  }, [user, token])

  // Cleanup object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (previewUrl) window.URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const loadReports = async () => {
    try {
      if (token) {
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`
      }

      const response = await apiClient.get('/vault/list')
      setReports(response.data.reports)
    } catch (error: any) {
      setError(error.response?.data?.detail || 'Failed to load reports')
    } finally {
      setLoading(false)
    }
  }

  const fetchReportBlob = async (reportId: string): Promise<{ blob: Blob, filename: string }> => {
    if (token) {
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`
    }

    const response = await apiClient.get(`/vault/get/${reportId}`)
    const { content, filename } = response.data
    
    const binaryString = window.atob(content)
    const len = binaryString.length
    const bytes = new Uint8Array(len)
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }
    
    const blob = new Blob([bytes], { type: 'application/pdf' })
    return { blob, filename }
  }

  const handlePreview = async (id: string, name: string) => {
    try {
      setPreviewLoading(true)
      setError('')
      const { blob } = await fetchReportBlob(id)
      const url = window.URL.createObjectURL(blob)
      setPreviewUrl(url)
      setPreviewFilename(name)
    } catch (err: any) {
      setError('Failed to load preview.')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleDownload = async (id: string) => {
    try {
      setError('')
      const { blob, filename } = await fetchReportBlob(id)
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (err: any) {
      setError('Failed to download report. Please try again.')
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to completely delete this report? This action cannot be undone.")) return;
    
    try {
      setError('')
      if (token) {
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`
      }
      await apiClient.delete(`/vault/delete/${id}`)
      setReports(reports.filter(r => r.id !== id))
    } catch (err: any) {
      setError('Failed to delete report. Please try again.')
    }
  }

  const closePreview = () => {
    if (previewUrl) window.URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setPreviewFilename('')
  }

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '2rem' }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: 0, color: '#333' }}>Assessment History</h2>
        </div>
        
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <div className="spinner"></div>
            <p>Loading history...</p>
          </div>
        ) : error ? (
          <div className="alert alert-error">
            {error}
          </div>
        ) : reports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <p>No saved reports found.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {reports.map((report) => (
              <div
                key={report.id}
                style={{
                  padding: '1.5rem',
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: '#fff'
                }}
              >
                <div>
                  {report.child_name && (
                    <h3 style={{ margin: 0, marginBottom: '0.4rem', fontSize: '1.15rem', color: '#333' }}>
                      {report.child_name}
                    </h3>
                  )}
                  <p style={{ margin: 0, marginBottom: '0.25rem', fontSize: '0.95rem', color: '#555' }}>
                    {report.filename}
                  </p>
                  <p style={{ margin: 0, color: '#888', fontSize: '0.85rem' }}>
                    Saved on {new Date(report.created_at).toLocaleString()}
                  </p>
                </div>
                
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => handlePreview(report.id, report.child_name || report.filename)}
                    disabled={previewLoading}
                    style={{ padding: '0.5rem 1rem' }}
                  >
                    Preview
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => handleDownload(report.id)}
                    style={{ padding: '0.5rem 1rem' }}
                  >
                    Download
                  </button>
                  <button
                    onClick={() => handleDelete(report.id)}
                    style={{ 
                      padding: '0.5rem',
                      background: 'none',
                      border: 'none',
                      color: '#e74c3c',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      textDecoration: 'underline'
                    }}
                    title="Delete Report"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewLoading && (
        <div className="pdf-preview-modal" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', 
          justifyContent: 'center', zIndex: 10000
        }}>
          <div className="spinner" style={{ borderColor: 'white', borderTopColor: 'transparent' }}></div>
        </div>
      )}

      {previewUrl && (
        <div className="pdf-preview-modal" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(0,0,0,0.8)', display: 'flex', flexDirection: 'column', 
          zIndex: 10000, padding: '2rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', color: 'white' }}>
            <h3 style={{ margin: 0 }}>Preview: {previewFilename}</h3>
            <button 
              onClick={closePreview}
              style={{ background: 'none', border: 'none', color: 'white', fontSize: '2rem', cursor: 'pointer', lineHeight: '1' }}
            >
              &times;
            </button>
          </div>
          <iframe 
            src={previewUrl} 
            title="PDF Preview"
            style={{ flex: 1, width: '100%', border: 'none', borderRadius: '8px', backgroundColor: 'white' }} 
          />
        </div>
      )}

    </div>
  )
}

export default HistoryPage