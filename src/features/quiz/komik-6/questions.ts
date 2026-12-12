import type { Comic6Question } from './types';

export const COMIC_6_QUESTIONS: readonly Comic6Question[] = [
  { id: 'komik6-q1', type: 'essay', question: 'Dalam tampilan bangunan Masjid Al-Akbar Surabaya terdapat bangun ruang apa saja, sebutkan!', questionEn: 'Which 3D shapes can you see in the Al-Akbar Mosque in Surabaya? Name them!', requiresManualGrading: true },
  { id: 'komik6-q2', type: 'essay', question: 'Di bagian atas bangunan Masjid Al-Akbar Surabaya terdapat jenis bangun ruang?', questionEn: 'What type of 3D shape can you see at the top of the Al-Akbar Mosque in Surabaya?', requiresManualGrading: true },
  { id: 'komik6-q3', type: 'essay', question: 'Bagaimana ciri-ciri kursi Wudhu pada Masjid Al-Akbar Surabaya?', questionEn: 'What are the properties of the ablution seats at the Al-Akbar Mosque in Surabaya?', requiresManualGrading: true },
  { id: 'komik6-q4', type: 'essay', question: 'Pada bangunan masjid Al-Akbar Surabaya terdapat bangunan yang menyerupai balok. Coba sekarang kalian sebutkan ciri-ciri balok', questionEn: 'A part of the Al-Akbar Mosque in Surabaya looks like a cuboid. Describe the properties of a cuboid.', requiresManualGrading: true },
  { id: 'komik6-q5', type: 'drawing', question: 'Gambarlah bangun ruang dengan ciri-ciri memiliki 8 titik sudut, 6 sisi berbentuk persegi panjang, dan 12 rusuk!', questionEn: 'Draw a 3D shape with 8 vertices, 6 rectangular faces, and 12 edges!', requiresManualGrading: true },
] as const;
