import {
  BookCopy,
  Package,
  BookOpen,
  Building2,
  ClipboardList,
  LayoutDashboard,
  GraduationCap,
  Landmark,
  Layers3,
  LibraryBig,
  Tags,
  Trash2,
} from 'lucide-react';

export const PLATFORM_ORGANISATION_CREATE_PATH = '/organisations/new';

export const GLOBAL_CURRICULUM_NAVIGATION = [
  { to: '/admin/subjects', color: 'violet', label: 'Subjects', icon: BookCopy },
  { to: '/topics', color: 'amber', label: 'Topics', icon: Tags },
  { to: '/admin/boards', color: 'amber', label: 'Boards', icon: Landmark },
  { to: '/admin/classes', color: 'violet', label: 'Class/Course', icon: GraduationCap },
];

export const PLATFORM_NAVIGATION = [
  {
    to: '/',
    label: 'Overview',
    icon: LayoutDashboard,
    description: 'Platform totals and growth.',
  },
  {
    to: '/organisations',
    color: 'green',
    label: 'Organisations',
    icon: Building2,
    description: 'Manage organisation access, limits, and payment records.',
  },
  { to: '/individuals', color: 'green', label: 'Individuals', icon: GraduationCap },
  {
    to: '/curriculum',
    color: 'violet',
    label: 'Global Curriculum',
    icon: LibraryBig,
    children: GLOBAL_CURRICULUM_NAVIGATION,
  },
  { to: '/question-bank', color: 'amber', label: 'Global Question Bank', icon: BookOpen },
  { to: '/mock-exams', color: 'blue', label: 'Platform Mocks', icon: ClipboardList },
  {
    to: '/exam-categories',
    color: 'violet',
    label: 'Exam Categories',
    icon: Tags,
    description: 'Organise bundles by exam and choose which categories learners see.',
  },
  {
    to: '/bundles',
    color: 'amber',
    label: 'Mock Test Bundles',
    icon: Package,
    description: 'Group published tests, set a one-time price and track sales.',
  },
  {
    to: '/plans',
    color: 'green',
    label: 'Individual AI Allowances',
    icon: Layers3,
    description: 'Manage AI question allowances for individuals.',
  },
  { to: '/admin/recycle-bin', label: 'Recycle Bin', icon: Trash2 },
];
