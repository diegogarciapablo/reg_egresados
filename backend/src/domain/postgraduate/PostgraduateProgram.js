export class PostgraduateProgram {
  constructor({
    id,
    slug,
    title,
    programType = "diploma",
    modality = "100% Virtual",
    description,
    objective = null,
    durationText = null,
    academicHours = 800,
    credits = 20,
    scheduleInfo = null,
    startDate = null,
    enrollmentDeadline = null,
    requirements = null,
    whatsappNumber = null,
    externalRegistrationUrl = null,
    contactEmail = null,
    brochurePdfUrl = null,
    status = "open",
    isActive = true,
    notificationSentAt = null,
    createdBy = null,
    createdAt = null,
    updatedAt = null,
    images = [],
    technologies = [],
  }) {
    this.id = id;
    this.slug = slug;
    this.title = title;
    this.programType = programType;
    this.modality = modality;
    this.description = description;
    this.objective = objective;
    this.durationText = durationText;
    this.academicHours = academicHours;
    this.credits = credits;
    this.scheduleInfo = scheduleInfo;
    this.startDate = startDate;
    this.enrollmentDeadline = enrollmentDeadline;
    this.requirements = requirements;
    this.whatsappNumber = whatsappNumber;
    this.externalRegistrationUrl = externalRegistrationUrl;
    this.contactEmail = contactEmail;
    this.brochurePdfUrl = brochurePdfUrl;
    this.status = status;
    this.isActive = Boolean(isActive);
    this.notificationSentAt = notificationSentAt;
    this.createdBy = createdBy;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.images = Array.isArray(images) ? images : [];
    this.technologies = Array.isArray(technologies) ? technologies : [];
  }
}
