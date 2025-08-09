import React from 'react';

// CouncilPanel.jsx
// Displays council archetype votes and risk/reward summary

const CouncilPanel = ({ job, votes, riskReward }) => (
  <div className="council-panel">
    <h2>{job.title}</h2>
    <div className="votes">
      {Object.entries(votes).map(([archetype, vote]) => (
        <span key={archetype} className={`vote vote-${vote}`}>{archetype}: {vote}</span>
      ))}
    </div>
    <div className="risk-reward">
      Risk: {riskReward.risk} | Reward: {riskReward.reward}
    </div>
  </div>
);

export default CouncilPanel;
