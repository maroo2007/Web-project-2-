import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Riddle from '../pages/visitor/Riddle';
import { fakeResponse, makeUser, mockApi, renderAt, signInAs } from './utils';
import type { RiddleView, Certificate } from '../lib/types';

jest.mock('../lib/socket', () => ({ useLive: () => undefined }));

const view = (over: Partial<RiddleView['step']> = {}, certificate: Certificate | null = null): RiddleView => ({
  step: {
    id: 's3',
    position: 3,
    riddle: 'I am the son of Ramesses II and my victory column stands in the Grand Hall. Who am I?',
    zone: 'Grand Hall',
    hint: null,
    hintUsed: false,
    solved: false,
    solvedInfo: null,
    ...over,
  },
  quest: { id: 'q1', title: 'Welcome to the GEM', stepCount: 5, museumName: 'Grand Egyptian Museum' },
  nextStepId: null,
  certificate,
});

const route = { route: '/me/quests/q1/steps/s3', path: '/me/quests/:questId/steps/:stepId' };

describe('Riddle page', () => {
  beforeEach(() => signInAs(makeUser('VISITOR')));

  // master doc test 22
  it('says "Close, which one?" for a CLOSE answer and announces it in the live region', async () => {
    const user = userEvent.setup();
    mockApi({
      'GET /me/quests/q1/steps/s3': () => view(),
      'POST /me/quests/q1/steps/s3/answer': () => ({ result: 'CLOSE', message: 'Close, which one?' }),
    });
    renderAt(<Riddle />, route);
    await user.type(await screen.findByLabelText(/type the name of the statue/i), 'Ramesses III');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    const live = screen.getByRole('status', { name: 'Answer result' });
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(await within(live).findByText('Close, which one?')).toBeInTheDocument();
  });

  // master doc test 23
  it('shows the certificate when the last answer completes the trail', async () => {
    const user = userEvent.setup();
    const cert: Certificate = {
      code: 'MQ-7F3K-9Q2D',
      issuedAt: '2026-12-03T10:00:00Z',
      visitorName: 'Nour',
      questTitle: 'Welcome to the GEM',
      museumName: 'Grand Egyptian Museum',
      stepCount: 5,
      points: 700,
      badge: { name: 'Welcome to the GEM', imageUrl: null },
    };
    mockApi({
      'GET /me/quests/q1/steps/s3': () => view(),
      'POST /me/quests/q1/steps/s3/answer': () => ({
        result: 'CORRECT',
        message: 'Correct',
        pointsAwarded: 150,
        totalPoints: 700,
        artifactName: 'Merneptah',
        fact: 'Son and successor of Ramesses II.',
        nextClue: null,
        nextStepId: null,
        questCompleted: true,
        badge: cert.badge,
        certificate: cert,
        photo: null,
      }),
    });
    renderAt(<Riddle />, route);
    await user.type(await screen.findByLabelText(/type the name of the statue/i), 'Merneptah');
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('Trail complete')).toBeInTheDocument();
    expect(screen.getByText('MQ-7F3K-9Q2D')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nour' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /print certificate/i })).toBeInTheDocument();
  });

  it('explains a locked step instead of showing a riddle', async () => {
    mockApi({
      'GET /me/quests/q1/steps/s3': () =>
        fakeResponse({ error: { code: 'STEP_LOCKED', message: 'Locked' } }, 403),
    });
    renderAt(<Riddle />, route);
    expect(await screen.findByText('This riddle is still locked')).toBeInTheDocument();
  });
});
