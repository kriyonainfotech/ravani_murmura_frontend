import React from 'react';
import { Store, LayoutDashboard } from 'lucide-react';
import AccountManager from '../../components/common/AccountManager';

const storeConfig = {
  endpoint: 'stores',
  icon: Store,
  singular: 'Store',
  plural: 'Stores',
  title: 'Manage Stores',
  subtitle: 'Create store logins and control who can access the store panel',
  addLabel: 'Add New Store',
  namePlaceholder: 'e.g. Main Branch',
  emailPlaceholder: 'store@example.com',
  // Open the store's own dashboard (same view the store sees after logging in)
  rowLink: { icon: LayoutDashboard, title: 'View store dashboard', to: (store) => `/dashboard?store=${encodeURIComponent(store.name)}` },
};

const StoreList = () => <AccountManager config={storeConfig} />;

export default StoreList;
