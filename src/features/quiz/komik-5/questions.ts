import type { Comic5Question } from './types';

export const COMIC_5_QUESTIONS: readonly Comic5Question[] = [
  {
    id: 'komik5-q1',
    type: 'essay',
    question: 'Di dalam komik, Nanda berdebat dengan Zitur tentang segitiga sama kaki, apa yang kamu ketahui tentang segitiga sama kaki?',
    questionEn: 'In the comic, Nanda and Zitur discuss isosceles triangles. What do you know about an isosceles triangle?',
    requiresManualGrading: true,
  },
  {
    id: 'komik5-q2',
    type: 'multiple_choice',
    question: 'Ubin keraton Sumenep berbentuk bangun datar apa?',
    questionEn: 'What 2D shape are the tiles at Sumenep Palace?',
    options: [
      { key: 'A', label: 'Persegi', labelEn: 'Square' },
      { key: 'B', label: 'Persegi panjang', labelEn: 'Rectangle' },
      { key: 'C', label: 'Segitiga', labelEn: 'Triangle' },
      { key: 'D', label: 'Lingkaran', labelEn: 'Circle' },
    ],
    requiresManualGrading: true,
  },
  {
    id: 'komik5-q3',
    type: 'essay',
    question: 'Pada komik, Vira melihat roda meriam berbentuk lingkaran, sebutkan benda lain yang berbentuk lingkaran yang kamu ketahui!',
    questionEn: 'In the comic, Vira sees a circular cannon wheel. Name another object shaped like a circle.',
    requiresManualGrading: true,
  },
  {
    id: 'komik5-q4',
    type: 'multiple_choice',
    question: 'Gerbang Keraton Sumenep memiliki motif berbentuk segitiga, berapa jumlah sisi dan sudut pada segitiga?',
    questionEn: 'The Sumenep Palace gate has a triangular pattern. How many sides and angles does a triangle have?',
    options: [
      { key: 'A', label: '2 sisi dan 2 sudut', labelEn: '2 sides and 2 angles' },
      { key: 'B', label: '3 sisi dan 3 sudut', labelEn: '3 sides and 3 angles' },
      { key: 'C', label: '4 sisi dan 4 sudut', labelEn: '4 sides and 4 angles' },
      { key: 'D', label: '5 sisi dan 5 sudut', labelEn: '5 sides and 5 angles' },
    ],
    correctAnswer: 'B',
    requiresManualGrading: false,
  },
  {
    id: 'komik5-q5',
    type: 'essay',
    question: 'Sebutkan bangun datar apa saja yang kamu ketahui di dalam komik tersebut!',
    questionEn: 'Name the 2D shapes you learned about in the comic!',
    requiresManualGrading: true,
  },
] as const;
