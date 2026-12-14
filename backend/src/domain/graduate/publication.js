export function isPublished(graduate) {
  return graduate.moderationStatus === "approved"
    && (graduate.visibility === "public" || graduate.visibility === "link_only");
}

export function publicGraduate(graduate) {
  const {
    moderationObservations, moderationUpdatedAt, revision, userId,
    phone, personalEmail, institutionalEmail, professionalLinks, linkedinUrl, githubUrl, portfolioUrl,
    ...profile
  } = graduate;
  return profile;
}
