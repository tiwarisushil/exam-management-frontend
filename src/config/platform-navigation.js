import {
  BookCopy,
  BookOpen,
  Building2,
  ClipboardList,
  Gauge,
  GraduationCap,
  Landmark,
  Layers3,
  LibraryBig,
  Tags,
  Trash2,
} from 'lucide-react';

export const GLOBAL_CURRICULUM_NAVIGATION = [
  { to: '/admin/subjects', label: 'Subjects', icon: BookCopy },
  { to: '/topics', label: 'Topics', icon: Tags },
  { to: '/admin/boards', label: 'Boards', icon: Landmark },
  { to: '/admin/classes', label: 'Classes', icon: GraduationCap },
  { to: '/admin/academic-options', label: 'Batches and courses', icon: Layers3 },
  { to: '/admin/recycle-bin', label: 'Recycle bin', icon: Trash2 },
];

export const PLATFORM_NAVIGATION = [
  {
    to: '/',
    label: 'Overview',
    icon: Gauge,
    description: 'Organisation activity and exam usage across the platform.',
  },
  {
    to: '/organisations',
    label: 'Organisations',
    icon: Building2,
    description: 'Manage organisation access, branding, and billing.',
  },
  {
    to: '/curriculum',
    label: 'Global curriculum',
    icon: LibraryBig,
    children: GLOBAL_CURRICULUM_NAVIGATION,
  },
  { to: '/question-bank', label: 'Global question bank', icon: BookOpen },
  { to: '/mock-exams', label: 'Platform mocks', icon: ClipboardList },
  { to: '/individuals', label: 'Individuals', icon: GraduationCap },
  {
    to: '/plans',
    label: 'Plans',
    icon: Layers3,
    description: 'Manage subscription limits and usage rates.',
  },
];
