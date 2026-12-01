import type { FestivalEvent } from '../types';

export const PRESET_BACKDROPS = [
  {
    id: 'institute',
    label: 'Training & Studio Lab',
    url: '/src/assets/images/jit_institute_banner_1796108703370.jpg',
  },
  {
    id: 'retail',
    label: 'Modern Cobalt Stage',
    url: '/src/assets/images/retail_offer_backdrop_1796108702672.jpg',
  },
  {
    id: 'festive',
    label: 'Festive Crimson & Gold',
    url: '/src/assets/images/festive_silk_backdrop_1796108703428.jpg',
  },
] as const;

export const INDIAN_FESTIVAL_CALENDAR: FestivalEvent[] = [
  {
    id: 'fest_durga_puja',
    name: 'Durga Puja',
    bengaliName: 'শারদীয়া দুর্গোৎসব',
    dateLabel: 'October · Autumn Festival',
    monthDay: '10-12',
    themeColor: '#b91c1c',
    defaultOfferIdea: 'Subho Sharadiya Wishes & Special Puja Admission / Shopping Offer',
  },
  {
    id: 'fest_diwali',
    name: 'Diwali & Kali Puja',
    bengaliName: 'শুভ দীপাবলি ও কালীপূজা',
    dateLabel: 'October / November',
    monthDay: '11-01',
    themeColor: '#d97706',
    defaultOfferIdea: 'Happy Diwali & Shubho Kali Puja Bright Futures Offer',
  },
  {
    id: 'fest_saraswati_puja',
    name: 'Saraswati Puja',
    bengaliName: 'বসন্ত পঞ্চমী ও সরস্বতী পূজা',
    dateLabel: 'February · Education & Arts',
    monthDay: '02-02',
    themeColor: '#ca8a04',
    defaultOfferIdea: 'Saraswati Puja Special Zero-Admission Fee Batch Enrollment',
  },
  {
    id: 'fest_pohela_boishakh',
    name: 'Pohela Boishakh',
    bengaliName: 'শুভ নববর্ষ (পহেলা বৈশাখ)',
    dateLabel: 'April 14 / 15 · Bengali New Year',
    monthDay: '04-15',
    themeColor: '#dc2626',
    defaultOfferIdea: 'Shubho Noboborsho Haalkhata Greetings & New Year Discount',
  },
  {
    id: 'fest_eid',
    name: 'Eid-ul-Fitr',
    bengaliName: 'ঈদ মুবারক',
    dateLabel: 'Spring · Eid Celebration',
    monthDay: '03-31',
    themeColor: '#059669',
    defaultOfferIdea: 'Warm Eid Mubarak Wishes & Festive Family Celebration Offer',
  },
  {
    id: 'fest_independence_day',
    name: 'Independence Day',
    bengaliName: 'স্বাধীনতা দিবস',
    dateLabel: 'August 15 · National Day',
    monthDay: '08-15',
    themeColor: '#1d4ed8',
    defaultOfferIdea: 'Happy Independence Day — Empowering Digital India Skill Drive',
  },
  {
    id: 'fest_teachers_day',
    name: "Teacher's Day",
    bengaliName: 'শিক্ষক দিবস',
    dateLabel: 'September 5 · Dr. S. Radhakrishnan',
    monthDay: '09-05',
    themeColor: '#0f766e',
    defaultOfferIdea: "Happy Teacher's Day Gratitude & Student Scholarship Announcement",
  },
  {
    id: 'fest_new_year',
    name: 'New Year',
    bengaliName: 'ইংরেজি নববর্ষ',
    dateLabel: 'January 1 · New Year Kickoff',
    monthDay: '01-01',
    themeColor: '#1e293b',
    defaultOfferIdea: 'Happy New Year — Fresh Goals, New Skills & Exclusive Early-Bird Offer',
  },
];
