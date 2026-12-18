const hasText = (val) => typeof val === "string" && val.trim().length > 0;
const hasPositiveNumber = (val) =>
  val !== null && val !== "" && Number.isFinite(Number(val)) && Number(val) > 0;

export function calculateProfileCompletion(user, seniorProfile = null) {
  if (!user) {
    return {
      percentage: 0,
      completedCount: 0,
      totalCount: 0,
      items: [],
      missing: [],
    };
  }

  const cpHandles = user.cpHandles || {};
  const linkedHandlesCount = Object.values(cpHandles).filter((h) =>
    hasText(h),
  ).length;

  // Core checks for every user
  const items = [
    {
      key: "name",
      label: "Full Name",
      completed: hasText(user.name),
      link: "/profile",
    },
    {
      key: "college",
      label: "College / University",
      completed: hasText(user.college),
      link: "/profile",
    },
    {
      key: "branch",
      label: "Branch",
      completed: hasText(user.branch),
      link: "/profile",
    },
    {
      key: "graduationYear",
      label: "Graduation Year",
      completed: hasPositiveNumber(user.graduationYear),
      link: "/profile",
    },
    {
      key: "cgpa",
      label: "CGPA",
      completed: hasPositiveNumber(user.cgpa),
      link: "/profile",
    },
    {
      key: "cpHandles",
      label: "Link at least 1 CP / GitHub handle",
      completed: linkedHandlesCount > 0,
      link: "/cp-dashboard",
    },
    {
      key: "resume",
      label: "Upload Resume",
      completed: hasText(user.resumeUrl),
      link: "/profile",
    },
  ];

  // Additional checks if the user is a senior
  if (user.role === "senior") {
    const sp = seniorProfile || user.seniorProfile || {};
    items.push(
      {
        key: "company",
        label: "Placed Company",
        completed: hasText(sp.company),
        link: "/profile",
      },
      {
        key: "role",
        label: "Job Role",
        completed: hasText(sp.role),
        link: "/profile",
      },
    );
  }
  const totalCount = items.length;
  const completedCount = items.filter((item) => item.completed).length;
  const percentage =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const missing = items.filter((item) => !item.completed);

  return {
    percentage,
    completedCount,
    totalCount,
    items,
    missing,
  };
}
