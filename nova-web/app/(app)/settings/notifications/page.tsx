"use client";

import { NotificationSettings } from "@features/settings/notification-settings";

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
        Уведомления
      </h2>
      <NotificationSettings />
    </div>
  );
}
