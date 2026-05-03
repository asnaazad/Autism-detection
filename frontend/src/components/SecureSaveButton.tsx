import React, { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import apiClient from '../api/client'
import '../App.css'

interface SecureSaveButtonProps {
  pdfBlob: Blob | null
  filename?: string
  childName?: string
}

const SecureSaveButton: React.FC<SecureSaveButtonProps> = ({ pdfBlob, filename, childName }) => {
  const { user, token } = useAuth()
  const [loading, setLoading] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  const handleSave = async () => {
    if (!pdfBlob) {
      setMessage({ type: 'error', text: 'No PDF data available' })
      return
    }

    if (!user || !token) {
      setMessage({ type: 'error', text: 'Please log in to save reports' })
      return
    }

    await saveToVault()
  }

  const saveToVault = async () => {
    if (!pdfBlob || isSaved) return

    setLoading(true)
    setMessage(null)

    try {
      // Convert PDF blob to base64
      const reader = new FileReader()
      reader.onload = async () => {
        try {
          const arrayBuffer = reader.result as ArrayBuffer
          const bytes = new Uint8Array(arrayBuffer)
          let binary = ''
          for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i])
          }
          const base64Data = btoa(binary)
          
          // Send raw base64 content to backend — server handles encryption
          const reportFilename = filename || `screening-report-${Date.now()}.pdf`
          
          await apiClient.post('/vault/save', {
            content: base64Data,
            filename: reportFilename,
            child_name: childName || ''
          })

          setIsSaved(true)
          setMessage({ type: 'success', text: 'Report saved to secure vault successfully!' })
          setTimeout(() => setMessage(null), 3000)
        } catch (error: any) {
          console.error('Save error:', error)
          setMessage({ 
            type: 'error', 
            text: error.response?.data?.detail || 'Failed to save report. Please try again.' 
          })
        } finally {
          setLoading(false)
        }
      }
      reader.onerror = () => {
        setMessage({ type: 'error', text: 'Failed to read PDF data' })
        setLoading(false)
      }
      reader.readAsArrayBuffer(pdfBlob)
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Failed to save report. Please try again.' })
      setLoading(false)
    }
  }


  return (
    <>
      <button
        className="btn btn-secondary"
        onClick={handleSave}
        disabled={loading || !pdfBlob || isSaved}
        style={{ flex: 1, backgroundColor: isSaved ? '#27ae60' : undefined, color: isSaved ? 'white' : undefined, borderColor: isSaved ? '#27ae60' : undefined }}
      >
        {isSaved ? '✓ Saved to Vault' : loading ? 'Saving...' : 'Save to Secure Vault'}
      </button>

      {message && (
        <div className={`alert alert-${message.type}`} style={{ marginTop: '0.5rem' }}>
          {message.text}
        </div>
      )}
    </>
  )
}

export default SecureSaveButton