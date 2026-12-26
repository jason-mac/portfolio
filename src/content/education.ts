// The Education panel.
import { GPA } from './profile';

export interface School {
  name: string;
  when: string;
  role: string;
  /** Three [value, caption] boxes. */
  stats?: [string, string][];
  coursework?: string[];
}

export const SCHOOLS: School[] = [
  {
    name: 'University of British Columbia',
    when: 'Grad May 2028',
    role: 'BASc Computer Engineering · Vancouver · 3rd year',
    stats: [
      [GPA, 'GPA'],
      ["Dean's", 'List'],
      ['2028', 'May grad'],
    ],
    coursework: [
      'DS&A',
      'Database Systems',
      'Computing Systems',
      'Machine Learning',
    ],
  },
  {
    name: 'Douglas College',
    when: 'May 2024',
    role: 'Engineering Associate · New Westminster · GPA 4.24 / 4.33',
  },
];
