import React, { useEffect } from 'react';
import { useGameStore } from './gameplay/useGameStore';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { RaceSetupScreen } from './screens/RaceSetupScreen';
import { GarageScreen } from './screens/GarageScreen';
import { RaceView } from './screens/RaceView';
import { ResultsScreen } from './screens/ResultsScreen';
import {
  AchievementsScreen,
  CareerScreen,
  CreditsScreen,
  EventsScreen,
  LeaderboardsScreen,
  SettingsScreen,
} from './screens/MetaScreens';

export const App: React.FC = () => {
  const { ready, screen, toast, bootstrap } = useGameStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  if (!ready) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#070a12',
          fontFamily: 'var(--font-display)',
          letterSpacing: '0.2em',
          color: '#00e5ff',
        }}
      >
        LOADING VELOCITY X...
      </div>
    );
  }

  return (
    <>
      {screen === 'menu' && <MainMenuScreen />}
      {screen === 'race-setup' && <RaceSetupScreen />}
      {screen === 'garage' && <GarageScreen />}
      {screen === 'career' && <CareerScreen />}
      {screen === 'events' && <EventsScreen />}
      {screen === 'leaderboards' && <LeaderboardsScreen />}
      {screen === 'achievements' && <AchievementsScreen />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'credits' && <CreditsScreen />}
      {screen === 'racing' && <RaceView />}
      {screen === 'replay' && <RaceView isReplay />}
      {screen === 'results' && <ResultsScreen />}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%) skewX(-10deg)',
            zIndex: 100,
            padding: '10px 24px',
            background: 'rgba(10, 18, 32, 0.92)',
            border: '1px solid #00e5ff',
            boxShadow: '0 0 24px rgba(0, 229, 255, 0.35)',
            fontFamily: 'var(--font-hud)',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: '0.08em',
          }}
        >
          <span style={{ display: 'inline-block', transform: 'skewX(10deg)' }}>{toast}</span>
        </div>
      )}
    </>
  );
};

export default App;
