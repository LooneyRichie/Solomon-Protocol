import React, { useState } from 'react';

export default function RecruiterAnalysisPanel() {
  const [url, setUrl] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const analyzeRecruiter = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/recruiters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      
      if (!res.ok) {
        throw new Error(`Analysis failed: ${res.status}`);
      }
      
      const data = await res.json();
      setResult(data);
      
    } catch (err) {
      console.error('Analysis error:', err);
      setError(`Failed to analyze recruiter: ${err.message}`);
    }
    setLoading(false);
  };

  const getLabelColor = (label) => {
    switch (label) {
      case 'legitimate': return '#00aa44';
      case 'fake': return '#dd3333';
      case 'suspicious': return '#ff8800';
      default: return '#666';
    }
  };

  return (
    <div style={{ margin: '2rem 0', padding: '1rem', background: '#f7f7f7', borderRadius: '0.7rem', boxShadow: '0 2px 8px #eee' }}>
      <h2 style={{ color: '#005566' }}>🤖 Recruiter Analysis</h2>
      <p style={{ color: '#666', fontSize: '0.9rem', marginBottom: '1rem' }}>
        Analyze recruiter profiles and job postings using RedisAI ML detection
      </p>
      
      <input
        type="text"
        placeholder="Enter recruiter page URL (LinkedIn, job posting, etc.)..."
        value={url}
        onChange={e => setUrl(e.target.value)}
        style={{ 
          width: '100%', 
          padding: '0.7rem', 
          fontSize: '1rem', 
          marginBottom: '1rem', 
          borderRadius: '0.5rem', 
          border: '1px solid #ccc',
          boxSizing: 'border-box'
        }}
      />
      
      <button 
        onClick={analyzeRecruiter} 
        style={{ 
          padding: '0.7rem 1.5rem', 
          borderRadius: '0.3rem', 
          background: url ? '#005566' : '#ccc', 
          color: '#fff', 
          border: 'none',
          cursor: url ? 'pointer' : 'not-allowed',
          fontWeight: 'bold',
          fontSize: '1rem'
        }} 
        disabled={loading || !url}
      >
        {loading ? 'Analyzing...' : 'Analyze with RedisAI'}
      </button>
      
      {error && (
        <div style={{ 
          marginTop: '1rem', 
          padding: '1rem',
          background: '#ffe6e6',
          border: '1px solid #ff4444',
          borderRadius: '0.5rem',
          color: '#dd3333'
        }}>
          {error}
        </div>
      )}
      
      {result && (
        <div style={{ 
          marginTop: '1rem', 
          background: '#fff', 
          padding: '1.5rem', 
          borderRadius: '0.5rem', 
          boxShadow: '0 1px 4px #eee',
          border: `2px solid ${getLabelColor(result.label)}`
        }}>
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            marginBottom: '1rem'
          }}>
            <h3 style={{ margin: 0, color: '#005566' }}>Analysis Result</h3>
            <span style={{
              background: getLabelColor(result.label),
              color: '#fff',
              padding: '0.3rem 0.8rem',
              borderRadius: '12px',
              fontSize: '0.9rem',
              fontWeight: 'bold',
              textTransform: 'uppercase'
            }}>
              {result.label}
            </span>
          </div>
          
          <div style={{ marginBottom: '1rem' }}>
            <strong>URL:</strong> 
            <div style={{ 
              fontSize: '0.9rem', 
              color: '#666', 
              marginTop: '0.3rem',
              wordBreak: 'break-all'
            }}>
              {result.url}
            </div>
          </div>
          
          {result.reasons && result.reasons.length > 0 && (
            <div style={{ marginBottom: '1rem' }}>
              <strong>Detection Reasons:</strong>
              <ul style={{ margin: '0.5rem 0', paddingLeft: '1.2rem' }}>
                {result.reasons.map((reason, i) => (
                  <li key={i} style={{ marginBottom: '0.3rem' }}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
          
          {result.redisAiResult && (
            <div style={{ 
              background: '#f0f8ff',
              padding: '1rem',
              borderRadius: '0.3rem',
              border: '1px solid #005566'
            }}>
              <strong style={{ color: '#005566' }}>🧠 RedisAI ML Analysis:</strong>
              <div style={{ marginTop: '0.5rem' }}>
                <div><strong>Prediction:</strong> {result.redisAiResult.prediction}</div>
                <div><strong>Confidence:</strong> {Math.round(result.redisAiResult.confidence * 100)}%</div>
              </div>
            </div>
          )}
          
          <div style={{ 
            marginTop: '1rem', 
            fontSize: '0.8rem', 
            color: '#666' 
          }}>
            Analyzed: {new Date(result.timestamp).toLocaleString()}
          </div>
        </div>
      )}
    </div>
  );
}
