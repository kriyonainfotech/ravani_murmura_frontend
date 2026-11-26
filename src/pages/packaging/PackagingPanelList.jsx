import React from 'react';
import { Package, LayoutDashboard } from 'lucide-react';
import AccountManager from '../../components/common/AccountManager';

const panelConfig = {
  endpoint: 'packaging-panels',
  icon: Package,
  singular: 'Packaging Panel',
  plural: 'Packaging Panels',
  title: 'Manage Packaging Panels',
  subtitle: 'Create packaging unit logins and control who can access the packaging panel',
  addLabel: 'Add Packaging Panel',
  namePlaceholder: 'e.g. Packaging Unit 1',
  emailPlaceholder: 'packaging@example.com',
  rowLink: { icon: LayoutDashboard, title: 'Open packaging operations', to: () => `/packaging/dashboard` },
};

const PackagingPanelList = () => <AccountManager config={panelConfig} />;

export default PackagingPanelList;
