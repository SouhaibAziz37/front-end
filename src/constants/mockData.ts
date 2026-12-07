import { Shot } from '../types';

/**
 * Static cricket shot reference definitions for offline fallback in the Shot Library
 * and shot-selection UI. Contains zero Player-specific activity, history, or scores.
 */
export const SHOTS: Shot[] = [
  {
    id: 'cover-drive',
    name: 'Cover Drive',
    description: 'Front-foot drive through the off side',
    keyPoints: [
      'Head over the front knee',
      'Smooth, full bat swing',
      'Elbow high, bat face straight',
    ],
  },
  {
    id: 'straight-drive',
    name: 'Straight Drive',
    description: 'Front-foot drive back past the bowler',
    keyPoints: [
      'Stay side-on',
      'Follow through down the ground',
      'Keep the head still',
    ],
  },
  {
    id: 'pull-shot',
    name: 'Pull Shot',
    description: 'Short ball hit across the line to the leg side',
    keyPoints: [
      'Move back and across',
      'Roll the wrists on contact',
      'Keep the ball down',
    ],
  },
  {
    id: 'sweep',
    name: 'Sweep',
    description: 'Low, spinning ball swept to the leg side',
    keyPoints: [
      'Get low on front knee',
      'Bat close to the pad',
      'Sweep along the ground',
    ],
  },
  {
    id: 'forward-defence',
    name: 'Forward Defence',
    description: 'Front-foot block to a good-length ball',
    keyPoints: [
      'Head over the ball',
      'Soft hands, bat close to the pad',
      'Let the ball drop at your feet',
    ],
  },
];
