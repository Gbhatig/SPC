import { UserProfile, UserRole } from '../types/spc';

export const USER_PROFILES: UserProfile[] = [
  {
    id: 'usr-qe-01',
    name: 'Dr. Elena Vance',
    role: 'quality_engineer',
    title: 'Lead Quality Engineer (CQE)',
    badge: 'QE',
  },
  {
    id: 'usr-op-01',
    name: 'Marcus Chen',
    role: 'operator',
    title: 'Line 4 Production Operator',
    badge: 'OP',
  },
  {
    id: 'usr-mg-01',
    name: 'Rajesh Patel',
    role: 'manager',
    title: 'Plant Quality Manager',
    badge: 'MGR',
  },
];

export interface RolePermissions {
  canAddData: boolean;
  canEditData: boolean;
  canLogReactionPlan: boolean;
  canCloseReactionPlan: boolean;
  canLockLimits: boolean;
  canExcludePoints: boolean;
  canEditMetadata: boolean;
  canImportData: boolean;
  canExportReports: boolean;
  canManageStudies: boolean;
}

export function getPermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'quality_engineer':
      return {
        canAddData: true,
        canEditData: true,
        canLogReactionPlan: true,
        canCloseReactionPlan: true,
        canLockLimits: true,
        canExcludePoints: true,
        canEditMetadata: true,
        canImportData: true,
        canExportReports: true,
        canManageStudies: true,
      };
    case 'operator':
      return {
        canAddData: true,
        canEditData: false,
        canLogReactionPlan: true,
        canCloseReactionPlan: false,
        canLockLimits: false,
        canExcludePoints: false,
        canEditMetadata: false,
        canImportData: false,
        canExportReports: true,
        canManageStudies: false,
      };
    case 'manager':
      return {
        canAddData: false,
        canEditData: false,
        canLogReactionPlan: false,
        canCloseReactionPlan: false,
        canLockLimits: false,
        canExcludePoints: false,
        canEditMetadata: false,
        canImportData: false,
        canExportReports: true,
        canManageStudies: false,
      };
  }
}
