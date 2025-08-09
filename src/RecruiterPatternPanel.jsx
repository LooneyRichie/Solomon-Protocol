import React, { useState } from 'react';

export default function RecruiterPatternPanel() {
  const [pattern, setPattern] = useState('');
  const [exists, setExists] = useState(null);
  const [theme, setTheme] = useState('');
  const [themeCount, setThemeCount] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const checkPattern = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/patterns/recruiter?pattern=${encodeURIComponent(pattern)}`);
      const data = await res.json();
      setExists(data.exists);
    } catch (err) {
      setError('Failed to check pattern');
    }
    setLoading(false);
  };

  const addPattern = async () => {
    setLoading(true);
    setError(null);
    try {
      await fetch('/api/patterns/recruiter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pattern })
      });
      setExists(true);
    } catch (err) {
      setError('Failed to add pattern');
    }
    setLoading(false);
  };

  const queryTheme = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/themes/review?theme=${encodeURIComponent(theme)}`);
      const data = await res.json();
      setThemeCount(data.count);
    } catch (err) {
      setError('Failed to query theme');
    }
    setLoading(false);
  };

  const incrementTheme = async () => {
    setLoading(true);
    setError(null);
    try {
      await fetch('/api/themes/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme })
      });
      await queryTheme();
    } catch (err) {
      setError('Failed to increment theme');
    }
    setLoading(false);
  };

  return (
    <div style={{ margin: '2rem 0', padding: '1rem', background: '#f7f7f7', borderRadius: '0.7rem', boxShadow: '0 2px 8px #eee' }}>
      <h2 style={{ color: '#005566', marginBottom: '1rem' }}>Recruiter Pattern & Review Analysis</h2>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: '#ff0000' }}>{error}</p>}
      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="pattern-input"><strong>Recruiter Pattern:</strong></label>
        <input
          id="pattern-input"
          type="text"
          value={pattern}
          onChange={e => setPattern(e.target.value)}
          placeholder="Enter pattern..."
          style={{ marginLeft: '1rem', padding: '0.4rem', borderRadius: '0.3rem', border: '1px solid #ccc' }}
        />
        <button onClick={checkPattern} style={{ marginLeft: '1rem', padding: '0.4rem 1rem', borderRadius: '0.3rem', background: '#005566', color: '#fff', border: 'none' }}>Check</button>
        <button onClick={addPattern} style={{ marginLeft: '1rem', padding: '0.4rem 1rem', borderRadius: '0.3rem', background: '#00cc66', color: '#fff', border: 'none' }}>Add</button>
        {exists !== null && (
          <span style={{ marginLeft: '1rem', color: exists ? '#00cc66' : '#ff3333', fontWeight: 'bold' }}>
            {exists ? 'Pattern exists in Bloom filter' : 'Pattern not found'}
          </span>
        )}
      </div>
      <div>
        <label htmlFor="theme-input"><strong>Review Theme:</strong></label>
        <input
          id="theme-input"
          type="text"
          value={theme}
          onChange={e => setTheme(e.target.value)}
          placeholder="Enter review theme..."
          style={{ marginLeft: '1rem', padding: '0.4rem', borderRadius: '0.3rem', border: '1px solid #ccc' }}
        />
        <button onClick={queryTheme} style={{ marginLeft: '1rem', padding: '0.4rem 1rem', borderRadius: '0.3rem', background: '#005566', color: '#fff', border: 'none' }}>Query</button>
        <button onClick={incrementTheme} style={{ marginLeft: '1rem', padding: '0.4rem 1rem', borderRadius: '0.3rem', background: '#00cc66', color: '#fff', border: 'none' }}>Increment</button>
        {themeCount !== null && (
          <span style={{ marginLeft: '1rem', color: '#005566', fontWeight: 'bold' }}>
            Theme count: {themeCount}
          </span>
        )}
      </div>
    </div>
  );
}
