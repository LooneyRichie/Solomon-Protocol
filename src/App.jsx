import React, { useState, useEffect } from 'react';
import CouncilVotePanel from './CouncilVotePanel.jsx';
import MarketMetricsPanel from './MarketMetricsPanel.jsx';
import RecruiterAnalysisPanel from './RecruiterAnalysisPanel.jsx';
import GhostJobPanel from './GhostJobPanel.jsx';

function App() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [jobTypeFilter, setJobTypeFilter] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const jobsPerPage = 20;

  useEffect(() => {
    const searchParams = new URLSearchParams();
    if (search.trim()) searchParams.append('query', search.trim());
    if (jobTypeFilter) searchParams.append('title', jobTypeFilter);
    if (countryFilter) searchParams.append('country', countryFilter);
    searchParams.append('page', currentPage.toString());
    searchParams.append('limit', jobsPerPage.toString());
    
    const queryString = searchParams.toString();
    const url = `/api/jobs/all${queryString ? `?${queryString}` : ''}`;
    
    setLoading(true);
    fetch(url)
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch jobs');
        return res.json();
      })
      .then(data => {
        const jobs = Array.isArray(data.jobs) ? data.jobs : Array.isArray(data) ? data : [];
        setTotalJobs(data.total || jobs.length);
        const enhanced = jobs.map(job => {
          const reward = Math.round(Math.random() * 100);
          const risk = Math.round(Math.random() * 100);
          const flags = [];
          const rewardFlags = [];
          
          // Job Quality Analysis
          let quality = 'good'; // default
          let qualityColor = '#00ff88'; // green
          
          // Ghost Job / Data Harvesting Detection
          const ghostJobIndicators = [
            job.description && job.description.includes('urgently hiring'),
            job.description && job.description.includes('immediate start'),
            job.description && job.description.includes('apply now'),
            job.description && job.description.includes('we are always hiring'),
            job.description && job.description.includes('multiple positions available'),
            job.title && job.title.includes('Multiple Openings'),
            job.title && job.title.includes('Various Positions'),
            // Vague requirements that match everyone
            job.description && job.description.includes('any experience level'),
            job.description && job.description.includes('entry level welcome'),
            job.description && job.description.includes('no experience required'),
            // Data collection phrases
            job.description && job.description.includes('build our talent pool'),
            job.description && job.description.includes('future opportunities'),
            job.description && job.description.includes('keep your resume on file'),
            // Additional ghost job patterns
            job.description && job.description.includes('all experience levels'),
            job.description && job.description.includes('growing company'),
            job.description && job.description.includes('expanding rapidly'),
            job.description && job.description.includes('send your resume'),
            job.description && job.description.includes('competitive salary'),
            job.description && job.description.includes('excellent benefits'),
            job.description && job.description.includes('work from home'),
            job.description && job.description.includes('flexible schedule'),
            // Suspicious posting patterns
            job.title && job.title.includes('(Remote)'),
            job.title && job.title.includes('Work From Home'),
            job.company && job.company.includes('Staffing') && job.description && job.description.length < 200,
            // Generic job titles that are almost always fake
            job.title && (job.title === 'Entry Level' || job.title === 'Work From Home' || job.title === 'Remote Work'),
            // Salary ranges that are suspiciously wide or vague
            job.description && (/\$25,000.*\$75,000/gi.test(job.description) || /\$30.*hour.*\$50.*hour/gi.test(job.description))
          ];
          
          const ghostJobScore = ghostJobIndicators.filter(Boolean).length;
          
          // Backend Ghost Job Detection (from Redis tracking)
          let isGhostFromBackend = false;
          let ghostReason = '';
          if (job.ghostJobData && job.ghostJobData.isGhost) {
            isGhostFromBackend = true;
            const ghostFlags = job.ghostJobData.flags || {};
            if (ghostFlags.unreasonablyLong) {
              ghostReason = `Ancient posting: ${job.ghostJobData.daysSincePosted} days old`;
            } else if (ghostFlags.overexposed && ghostFlags.persistent) {
              ghostReason = `Overexposed: seen ${job.ghostJobData.seenCount} times over ${job.ghostJobData.daysSincePosted} days`;
            } else {
              ghostReason = `Posted ${job.ghostJobData.daysSincePosted} days ago, seen ${job.ghostJobData.seenCount} times`;
            }
          }
          
          // Fake Job Detection (original scam patterns)
          if (job.description && (
            job.description.includes('must check inbox hourly') ||
            job.description.includes('$2.000+ monthly') ||
            job.description.includes('Reply to LinkedIn leads') ||
            job.description.includes('study this training with focused 15 minutes') ||
            job.description.includes('reply from here:') ||
            job.description.includes('full time dm setter')
          )) {
            quality = 'fake';
            qualityColor = '#ff4444'; // red
            flags.push('Fake/Scam Job');
          }
          // Ghost Job Detection (data harvesting or backend detection)
          else if (ghostJobScore >= 4 || isGhostFromBackend) {
            quality = 'fake';
            qualityColor = '#ff4444'; // red
            if (isGhostFromBackend) {
              flags.push(`Ghost Job - ${ghostReason}`);
            } else {
              flags.push('Ghost Job - Data Harvesting');
            }
          }
          // Suspicious Job Detection (potential ghost job)
          else if (ghostJobScore >= 2 || (job.ghostJobData && job.ghostJobData.reason === 'suspicious') || (job.description && (
            job.description.includes('we are growing rapidly') ||
            job.description.includes('expanding team') ||
            job.description.includes('dynamic environment') ||
            job.description.includes('fast-paced company')
          ))) {
            quality = 'bad';
            qualityColor = '#ffaa00'; // yellow/orange
            if (job.ghostJobData && job.ghostJobData.reason === 'suspicious') {
              const suspiciousFlags = job.ghostJobData.flags || {};
              if (suspiciousFlags.aging && suspiciousFlags.frequentlySeen) {
                flags.push(`Suspicious - ${job.ghostJobData.daysSincePosted} days old, seen ${job.ghostJobData.seenCount} times`);
              } else if (suspiciousFlags.aging) {
                flags.push(`Aging posting - ${job.ghostJobData.daysSincePosted} days old`);
              } else if (suspiciousFlags.frequentlySeen) {
                flags.push(`Frequently seen - ${job.ghostJobData.seenCount} times`);
              } else {
                flags.push('Under review - potential ghost job');
              }
            } else {
              flags.push('Potential Ghost Job');
            }
          }
          // Bad Job Detection (original patterns)
          else if (risk > 70 || reward < 30 || 
                   (job.description && (
                     job.description.includes('USA RESIDENTS ONLY') ||
                     job.description.includes('DO NOT SUBMIT YOUR INFORMATION IF YOU ARE NOT')
                   ))) {
            quality = 'bad';
            qualityColor = '#ffaa00'; // yellow/orange
            flags.push('High Risk/Low Reward');
          }
          // Good Job markers
          else if (reward > 60 && risk < 50) {
            flags.push('Good Opportunity');
          }
          
          if (risk > 70) flags.push('High Risk');
          if (reward < 40) flags.push('Toxic Environment');
          if (Math.random() > 0.5) rewardFlags.push('Remote Work');
          if (Math.random() > 0.6) rewardFlags.push('Health Benefits');
          
          return { ...job, reward, risk, flags, rewardFlags, quality, qualityColor };
        });
        
        // Sort jobs: good first, then bad, then fake
        const sortedJobs = enhanced.sort((a, b) => {
          const order = { 'good': 0, 'bad': 1, 'fake': 2 };
          return order[a.quality] - order[b.quality];
        });
        
        setJobs(sortedJobs);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [search, jobTypeFilter, countryFilter, currentPage]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, jobTypeFilter, countryFilter]);

  const totalPages = Math.ceil(totalJobs / jobsPerPage);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredJobs = jobs.filter(job => {
    if (!search.trim()) return true; // Show all jobs when search is empty
    
    const searchLower = search.toLowerCase();
    const titleMatch = job.title && job.title.toLowerCase().includes(searchLower);
    const companyMatch = job.company && job.company.toLowerCase().includes(searchLower);
    const locationMatch = job.location && job.location.toLowerCase().includes(searchLower);
    const tagsMatch = job.tags && job.tags.some(tag => tag.toLowerCase().includes(searchLower));
    
    return titleMatch || companyMatch || locationMatch || tagsMatch;
  });

  return (
    <div style={{ maxWidth: 600, margin: '2rem auto', padding: '1rem' }}>
      <h1 style={{ color: '#005566' }}>🔍 Solomon Protocol — Universal Job Search</h1>
      <p style={{ color: '#666', fontStyle: 'italic', marginBottom: '1rem' }}>
        Real opportunities only. All industries. All countries. No ghost jobs.
      </p>
      <GhostJobPanel />
      <MarketMetricsPanel />
      <RecruiterAnalysisPanel />
      
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Search jobs (e.g., 'developer', 'nurse', 'teacher', 'analyst')..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: '100%', padding: '0.7rem', borderRadius: '4px', border: '2px solid #ddd' }}
          />
          <select 
            value={jobTypeFilter} 
            onChange={e => setJobTypeFilter(e.target.value)}
            style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd' }}
          >
            <option value="">All Job Types</option>
            <option value="developer">Software Developer</option>
            <option value="engineer">Engineer</option>
            <option value="analyst">Analyst</option>
            <option value="manager">Manager</option>
            <option value="designer">Designer</option>
            <option value="nurse">Nurse</option>
            <option value="teacher">Teacher</option>
            <option value="marketing">Marketing</option>
            <option value="sales">Sales</option>
            <option value="accounting">Accounting</option>
            <option value="medical">Medical/Healthcare</option>
            <option value="coding">Medical Coding</option>
            <option value="remote">Remote Work</option>
            <option value="entry">Entry Level</option>
            <option value="senior">Senior Level</option>
          </select>
          <select
            value={countryFilter}
            onChange={e => setCountryFilter(e.target.value)}
            style={{ padding: '0.7rem', borderRadius: '4px', border: '2px solid #ddd' }}
          >
            <option value="">All Countries</option>
            <option value="United States">🇺🇸 United States</option>
            <option value="Canada">🇨🇦 Canada</option>
            <option value="United Kingdom">🇬🇧 United Kingdom</option>
            <option value="Australia">🇦🇺 Australia</option>
            <option value="Germany">🇩🇪 Germany</option>
            <option value="European Union">🇪🇺 European Union</option>
            <option value="Remote/Global">🌍 Remote/Global</option>
          </select>
        </div>
        {(search || jobTypeFilter || countryFilter) && (
          <div style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.5rem' }}>
            Searching for: {[search, jobTypeFilter, countryFilter].filter(Boolean).join(' + ')}
          </div>
        )}
        
        {/* Pagination Info */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          fontSize: '0.9rem', 
          color: '#666',
          marginBottom: '1rem'
        }}>
          <span>
            {totalJobs > 0 ? (
              `Showing ${ ((currentPage - 1) * jobsPerPage) + 1}-${Math.min(currentPage * jobsPerPage, totalJobs)} of ${totalJobs} jobs`
            ) : (
              'No jobs found'
            )}
          </span>
          {totalPages > 1 && (
            <span>Page {currentPage} of {totalPages}</span>
          )}
        </div>
      </div>
      {loading && <p>Loading jobs...</p>}
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {filteredJobs.map((job, idx) => (
          <li key={idx} style={{ 
            background: job.qualityColor ? `${job.qualityColor}15` : '#f7f7f7',
            border: `2px solid ${job.qualityColor || '#ddd'}`,
            marginBottom: '1rem', 
            padding: '1rem',
            borderRadius: '8px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h3 style={{ margin: 0, flex: 1 }}>{job.title || 'Job Title'}</h3>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                {job.country && (
                  <span style={{
                    background: '#0066cc',
                    color: '#fff',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '12px',
                    fontSize: '0.7rem',
                    fontWeight: 'bold'
                  }}>
                    �� {job.country}
                  </span>
                )}
                <span style={{
                  background: job.qualityColor || '#ddd',
                  color: '#fff',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '12px',
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  textTransform: 'uppercase'
                }}>
                  {job.quality || 'unknown'}
                </span>
              </div>
            </div>
            <p style={{ margin: '0.5rem 0' }}>@ {job.company || 'Company'} • {job.location || 'Location not specified'}</p>
            <p style={{ margin: '0.5rem 0' }}>Reward: {job.reward} | Risk: {job.risk}</p>
            {job.flags && job.flags.length > 0 && (
              <div style={{ marginBottom: '0.5rem' }}>
                {job.flags.map((flag, i) => (
                  <span key={i} style={{
                    background: flag.includes('Ghost Job') ? '#ff4444' : '#ff6b6b',
                    color: '#fff',
                    padding: '0.2rem 0.4rem',
                    borderRadius: '4px',
                    fontSize: '0.7rem',
                    marginRight: '0.3rem',
                    display: 'inline-block',
                    marginBottom: '0.2rem'
                  }}>
                    {flag.includes('Ghost Job') ? '👻' : '⚠️'} {flag}
                  </span>
                ))}
              </div>
            )}
            {job.ghostJobData && job.ghostJobData.reason === 'normal' && job.ghostJobData.daysSincePosted > 14 && (
              <div style={{ marginBottom: '0.5rem' }}>
                <span style={{
                  background: '#4CAF50',
                  color: '#fff',
                  padding: '0.2rem 0.4rem',
                  borderRadius: '4px',
                  fontSize: '0.7rem',
                  marginRight: '0.3rem'
                }}>
                  ✅ Legitimate - Posted {job.ghostJobData.daysSincePosted} days ago, tracked {job.ghostJobData.seenCount} times
                </span>
              </div>
            )}
            <CouncilVotePanel jobId={job.id || idx} userId="demo" />
          </li>
        ))}
      </ul>
      
      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center',
          gap: '0.5rem',
          marginTop: '2rem',
          padding: '1rem'
        }}>
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              border: '1px solid #ddd',
              background: currentPage === 1 ? '#f5f5f5' : '#fff',
              color: currentPage === 1 ? '#999' : '#333',
              cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
            }}
          >
            ← Previous
          </button>
          
          {/* Page numbers */}
          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
            let pageNum;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }
            
            return (
              <button
                key={pageNum}
                onClick={() => handlePageChange(pageNum)}
                style={{
                  padding: '0.5rem 0.75rem',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  background: currentPage === pageNum ? '#005566' : '#fff',
                  color: currentPage === pageNum ? '#fff' : '#333',
                  cursor: 'pointer',
                  fontWeight: currentPage === pageNum ? 'bold' : 'normal'
                }}
              >
                {pageNum}
              </button>
            );
          })}
          
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              border: '1px solid #ddd',
              background: currentPage === totalPages ? '#f5f5f5' : '#fff',
              color: currentPage === totalPages ? '#999' : '#333',
              cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
            }}
          >
            Next →
          </button>
        </div>
      )}
      
      {filteredJobs.length === 0 && !loading && !error && <p>No jobs found.</p>}
    </div>
  );
}

export default App;
