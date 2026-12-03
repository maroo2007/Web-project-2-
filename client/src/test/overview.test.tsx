import { screen } from '@testing-library/react';
import Overview from '../pages/staff/Overview';
import { makeUser, mockApi, renderAt, signInAs } from './utils';
import type { Overview as OverviewData } from '../lib/types';

jest.mock('../lib/socket', () => ({ useLive: () => undefined }));

const data: OverviewData = {
  cards: { riddleOpens: 1240, correctAnswers: 860, activeVisitors: 97, trailsCompleted: 31, completionRate: 0.42 },
  opensAndSolvesPerDay: [
    { date: '2026-12-01', opens: 40, solves: 28 },
    { date: '2026-12-02', opens: 52, solves: 33 },
  ],
  topArtifacts: [{ artifactId: 'a1', name: 'Ramesses II', opens: 180 }],
  stuckSteps: [{ stepId: 's1', position: 4, questTitle: 'Kings on the Stairs', artifactName: 'Thutmose III', wrong: 44, hintRate: 0.61, dropOff: 9 }],
  funnel: { started: 120, halfway: 70, completed: 31 },
};

const route = { route: '/staff/m1', path: '/staff/:museumId' };

// master doc test 26
describe('Curator overview dashboard', () => {
  beforeEach(() => signInAs(makeUser('CURATOR')));

  it('renders stat cards and every chart section from the API', async () => {
    mockApi({
      'GET /staff/museums/m1/quests': () => ({ data: [], meta: { page: 1, pageSize: 50, total: 0, totalPages: 0 } }),
      'GET /staff/museums/m1/overview': () => data,
      'GET /staff/museums/m1/activity-feed': () => ({ data: [] }),
    });
    renderAt(<Overview />, route);
    expect(await screen.findByText('1,240')).toBeInTheDocument();
    expect(screen.getByText('42%')).toBeInTheDocument();
    expect(screen.getByText('Completion rate')).toBeInTheDocument();
    for (const title of ['Riddle opens and solved steps per day', 'Most opened riddles', 'Completion funnel', 'Where visitors get stuck']) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(await screen.findByText(/no activity yet/i)).toBeInTheDocument();
  });

  it('shows the empty state in charts when the range has no data', async () => {
    mockApi({
      'GET /staff/museums/m1/quests': () => ({ data: [], meta: { page: 1, pageSize: 50, total: 0, totalPages: 0 } }),
      'GET /staff/museums/m1/overview': () => ({
        ...data,
        cards: { riddleOpens: 0, correctAnswers: 0, activeVisitors: 0, trailsCompleted: 0, completionRate: 0 },
        opensAndSolvesPerDay: [],
        topArtifacts: [],
        stuckSteps: [],
      }),
      'GET /staff/museums/m1/activity-feed': () => ({ data: [] }),
    });
    renderAt(<Overview />, route);
    expect((await screen.findAllByText('No data for this range yet.')).length).toBe(3);
  });
});
