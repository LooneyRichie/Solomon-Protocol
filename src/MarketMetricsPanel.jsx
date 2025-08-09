import React, { useEffect, useState } from 'react';

export default function MarketMetricsPanel() {
  const [volatility, setVolatility] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/metrics/volatility?start=-&end=+')
      .then(res => res.json())
      .then(data => {
        setVolatility(data.volatility || []);
        setLoading(false);
      })
      .catch(err => {
        setError('Failed to fetch market volatility');
        setLoading(false);
      });
  }, []);

  return (
    <div style={{ margin: '2rem 0', padding: '1rem', background: '#f7f7f7', borderRadius: '0.7rem', boxShadow: '0 2px 8px #eee' }}>
      <h2 style={{ color: '#005566', marginBottom: '1rem' }}>📊 Market Metrics</h2>
      {loading && <p>Loading market data...</p>}
      {error && <p style={{ color: '#ff0000' }}>{error}</p>}
      
      <div style={{ background: '#fff', padding: '1rem', borderRadius: '0.5rem', boxShadow: '0 1px 4px #eee' }}>
        <strong style={{ color: '#005566' }}>Job Market Volatility:</strong>
        <div style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
          {volatility.length > 0 ? (
            <div>
              <div style={{ color: '#666', marginBottom: '0.5rem' }}>
                Latest {volatility.length} data points:
              </div>
              <div style={{ maxHeight: 120, overflowY: 'auto', border: '1px solid #eee', borderRadius: '0.3rem', padding: '0.5rem' }}>
                {volatility.slice(-10).map(([ts, val], i) => (
                  <div key={i} style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between',
                    padding: '0.2rem 0',
                    borderBottom: i < volatility.slice(-10).length - 1 ? '1px solid #f0f0f0' : 'none'
                  }}>
                    <span style={{ color: '#666' }}>
                      {new Date(ts).toLocaleTimeString()}
                    </span>
                    <span style={{ 
                      color: val > 90 ? '#dd3333' : val > 70 ? '#ff8800' : '#00aa44',
                      fontWeight: 'bold'
                    }}>
                      {val.toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#666' }}>
                🟢 Low (0-70) | 🟡 Medium (70-90) | 🔴 High (90+)
              </div>
            </div>
          ) : (
            <div style={{ color: '#666', fontStyle: 'italic' }}>
              No volatility data available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
