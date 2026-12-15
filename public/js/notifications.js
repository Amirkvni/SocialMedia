async function markNotificationsAsRead() {
  try {
    const response = await fetch("/notifications/mark-as-read", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Failed to mark notifications as read.");
    }

    await getUnreadNotificationsCount();
  } catch (error) {
    console.error("Mark Notifications As Read Error:", error);
  }
}

async function getUnreadNotificationsCount() {
  try {
    const badge = document.getElementById("notification-count");

    // صفحه موبایل ممکن است Badge نداشته باشد.
    if (!badge) return;

    const response = await fetch("/notifications/unread-count");
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error("Failed to get unread notifications count.");
    }

    badge.textContent = data.unreadCount;
    badge.style.display = data.unreadCount > 0 ? "flex" : "none";
  } catch (error) {
    console.error("Get Unread Notifications Error:", error);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const notificationFilters = document.querySelectorAll(".notification-filter");

  const notificationItems = document.querySelectorAll(".notification-item");

  const notificationsPanel = document.getElementById("notifications-panel");

  const notificationToggles = document.querySelectorAll(".notification-toggle");

  const closeNotifications = document.getElementById("close-notifications");

  const isNotificationsPage = document.querySelector(".notifications-page");

  // Filter notifications (shared between desktop and mobile)
  notificationFilters.forEach((filterButton) => {
    filterButton.addEventListener("click", () => {
      const selectedType = filterButton.dataset.filter;

      notificationFilters.forEach((button) => {
        button.classList.toggle("active", button === filterButton);
      });

      notificationItems.forEach((item) => {
        const matches =
          selectedType === "all" || item.dataset.type === selectedType;

        item.hidden = !matches;
      });
    });
  });

  // Mobile notifications page
  if (isNotificationsPage) {
    markNotificationsAsRead();
    return;
  }

  // Desktop notifications panel
  if (!notificationsPanel) return;

  function setNotificationsState(isOpen) {
    notificationsPanel.classList.toggle("is-open", isOpen);

    notificationsPanel.setAttribute("aria-hidden", String(!isOpen));

    if (isOpen) {
      markNotificationsAsRead();
    }

    notificationToggles.forEach((toggle) => {
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  notificationToggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const isOpen = notificationsPanel.classList.contains("is-open");

      setNotificationsState(!isOpen);
    });
  });

  if (closeNotifications) {
    closeNotifications.addEventListener("click", () => {
      setNotificationsState(false);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setNotificationsState(false);
    }
  });

  // Initial state
  setNotificationsState(false);

  getUnreadNotificationsCount();

  setInterval(getUnreadNotificationsCount, 10000);
});
