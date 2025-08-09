import React, { useState } from 'react';

// CouncilVotePanel.jsx
// Allows user to submit and view council votes for a job

const voteOptions = [
  { value: 'good', label: 'Good', color: '#00aa44', icon: '✅' },
  { value: 'bad', label: 'Bad', color: '#ff8800', icon: '⚠️' },
  { value: 'fake', label: 'Fake', color: '#dd3333', icon: '🚫' }
];

export default function CouncilVotePanel({ jobId, userId }) {
  const [vote, setVote] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  // Submit vote to backend
  const submitVote = async () => {
    setLoading(true);
    await fetch('/api/council/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, jobId, vote })
    });
    setLoading(false);
    setResult('Vote submitted!');
  };

  // Retrieve vote from backend
  const getVote = async () => {
    setLoading(true);
    const res = await fetch(`/api/council/vote?userId=${userId}&jobId=${jobId}`);
    const data = await res.json();
    setLoading(false);
    setResult(data.vote);
  };

  const getVoteOption = (voteValue) => {
    return voteOptions.find(opt => opt.value === voteValue);
  };

  return (
    <div style={{ margin: '2rem 0', padding: '1rem', background: '#f7f7f7', borderRadius: '0.7rem', boxShadow: '0 2px 8px #eee' }}>
      <h2 style={{ color: '#005566', marginBottom: '1.5rem' }}>🏛️ Council Vote</h2>
      
      <div style={{ 
        background: '#fff', 
        padding: '1.5rem', 
        borderRadius: '0.5rem',
        boxShadow: '0 1px 4px #eee',
        marginBottom: '1.5rem'
      }}>
        <label style={{ 
          fontWeight: 'bold', 
          color: '#005566', 
          display: 'block', 
          marginBottom: '1rem',
          fontSize: '1.1rem'
        }}>
          How do you rate this job opportunity?
        </label>
        
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          {voteOptions.map(option => (
            <button
              key={option.value}
              onClick={() => setVote(option.value)}
              style={{
                padding: '1rem 1.5rem',
                border: vote === option.value ? `3px solid ${option.color}` : '2px solid #ddd',
                borderRadius: '0.5rem',
                background: vote === option.value ? option.color : '#fff',
                color: vote === option.value ? '#fff' : option.color,
                fontWeight: 'bold',
                cursor: 'pointer',
                fontSize: '1rem',
                minWidth: '120px',
                textAlign: 'center',
                transition: 'all 0.2s ease',
                transform: vote === option.value ? 'scale(1.05)' : 'scale(1)'
              }}
            >
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
                {option.icon}
              </div>
              {option.label}
            </button>
          ))}
        </div>
        
        {vote && (
          <div style={{ 
            marginTop: '1rem', 
            textAlign: 'center',
            fontSize: '1rem', 
            color: getVoteOption(vote)?.color,
            fontWeight: 'bold'
          }}>
            ✓ Selected: {vote.toUpperCase()}
          </div>
        )}
      </div>
      
      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
        <button 
          onClick={submitVote} 
          disabled={loading || !vote}
          style={{ 
            padding: '0.7rem 1.5rem', 
            borderRadius: '0.3rem', 
            background: vote ? '#005566' : '#ccc', 
            color: '#fff', 
            border: 'none',
            cursor: vote ? 'pointer' : 'not-allowed',
            fontWeight: 'bold',
            fontSize: '1rem'
          }}
        >
          {loading ? 'Submitting...' : 'Submit Vote'}
        </button>
        <button 
          onClick={getVote} 
          disabled={loading}
          style={{ 
            padding: '0.7rem 1.5rem', 
            borderRadius: '0.3rem', 
            background: '#fff', 
            color: '#005566', 
            border: '2px solid #005566',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '1rem'
          }}
        >
          {loading ? 'Loading...' : 'View My Vote'}
        </button>
      </div>
      
      {result && (
        <div style={{ 
          marginTop: '1rem', 
          padding: '1rem',
          background: '#fff',
          borderRadius: '0.5rem',
          border: '1px solid #00aa44',
          color: '#005566', 
          fontWeight: 'bold',
          textAlign: 'center'
        }}>
          {typeof result === 'string' ? result : JSON.stringify(result, null, 2)}
        </div>
      )}
    </div>
  );
}
