import {
  BookCopy,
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
    description: 'Manage organisation access, branding, and billing.',
  },
  { to: '/individuals', color: 'green', label: 'Individuals', icon: GraduationCap },
  {
    to: '/curriculum',
    color: 'violet',
    label: 'Global curriculum',
    icon: LibraryBig,
    children: GLOBAL_CURRICULUM_NAVIGATION,
  },
  { to: '/question-bank', color: 'amber', label: 'Global question bank', icon: BookOpen },
  { to: '/mock-exams', color: 'blue', label: 'Platform mocks', icon: ClipboardList },
  {
    to: '/plans',
    color: 'green',
    label: 'Plans',
    icon: Layers3,
    description: 'Manage organisation subscriptions and individual mock access.',
  },
  { to: '/admin/recycle-bin', label: 'Recycle bin', icon: Trash2 },
];
