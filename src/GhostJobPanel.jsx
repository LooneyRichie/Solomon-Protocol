import React, { useState, useEffect } from 'react';

const GhostJobPanel = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/ghost-jobs/stats')
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch ghost job stats');
        return res.json();
      })
      .then(data => {
        setStats(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <div style={{ padding: '1rem', background: '#f8f8f8', borderRadius: '8px', marginBottom: '1rem' }}>
    Loading ghost job statistics...
  </div>;

  if (error) return <div style={{ padding: '1rem', background: '#fff2f2', border: '2px solid #ff6b6b', borderRadius: '8px', marginBottom: '1rem' }}>
    <strong>⚠️ Error:</strong> {error}
  </div>;

  if (!stats) return null;

  const ghostPercentage = stats.totalTracked > 0 ? ((stats.ghostJobs / stats.totalTracked) * 100).toFixed(1) : 0;
  const suspiciousPercentage = stats.totalTracked > 0 ? ((stats.suspiciousJobs / stats.totalTracked) * 100).toFixed(1) : 0;

  return (
    <div style={{ 
      background: '#fff8f0', 
      border: '2px solid #ff9500', 
      borderRadius: '8px', 
      padding: '1rem', 
      marginBottom: '1rem' 
    }}>
      <h3 style={{ margin: '0 0 1rem 0', color: '#cc4400' }}>
        🕵️ Ghost Job Detection Report
      </h3>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ textAlign: 'center', padding: '0.5rem', background: '#fff', borderRadius: '6px' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#333' }}>{stats.totalTracked}</div>
          <div style={{ fontSize: '0.8rem', color: '#666' }}>Jobs Tracked</div>
        </div>
        
        <div style={{ textAlign: 'center', padding: '0.5rem', background: '#ffebee', borderRadius: '6px' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#d32f2f' }}>{stats.ghostJobs}</div>
          <div style={{ fontSize: '0.8rem', color: '#666' }}>Ghost Jobs ({ghostPercentage}%)</div>
        </div>
        
        <div style={{ textAlign: 'center', padding: '0.5rem', background: '#fff3e0', borderRadius: '6px' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#f57c00' }}>{stats.suspiciousJobs}</div>
          <div style={{ fontSize: '0.8rem', color: '#666' }}>Suspicious ({suspiciousPercentage}%)</div>
        </div>
        
        <div style={{ textAlign: 'center', padding: '0.5rem', background: '#e8f5e8', borderRadius: '6px' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2e7d32' }}>{stats.normalJobs}</div>
          <div style={{ fontSize: '0.8rem', color: '#666' }}>Normal Jobs</div>
        </div>
      </div>

      {stats.examples && stats.examples.length > 0 && (
        <div>
          <h4 style={{ margin: '1rem 0 0.5rem 0', color: '#cc4400' }}>Examples of Problematic Jobs:</h4>
          {stats.examples.map((example, idx) => (
            <div key={idx} style={{ 
              background: example.status === 'ghost' ? '#ffebee' : '#fff3e0',
              border: `1px solid ${example.status === 'ghost' ? '#ff6b6b' : '#ffb74d'}`,
              borderRadius: '4px',
              padding: '0.5rem',
              marginBottom: '0.5rem',
              fontSize: '0.9rem'
            }}>
              <strong>{example.title}</strong> @ {example.company}
              <br />
              <span style={{ color: '#666' }}>
                Posted {example.daysSincePosted} days ago • Seen {example.seenCount} times • 
                <span style={{ 
                  color: example.status === 'ghost' ? '#d32f2f' : '#f57c00',
                  fontWeight: 'bold'
                }}>
                  {example.status === 'ghost' ? 'GHOST JOB' : 'SUSPICIOUS'}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div style={{ 
        marginTop: '1rem', 
        padding: '0.8rem', 
        background: '#e3f2fd', 
        borderRadius: '6px', 
        fontSize: '0.9rem',
        color: '#1565c0'
      }}>
        <strong>🛡️ Protection Active:</strong> Solomon Protocol tracks job posting patterns to identify "ghost jobs" - 
        listings that collect applications without hiring. Jobs posted for 30+ days or seen excessively are flagged as data harvesting operations.
      </div>
    </div>
  );
};

export default GhostJobPanel;
