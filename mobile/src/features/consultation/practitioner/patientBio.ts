interface PatientBio {
  birthDate?: string | null;
  gender?: string | null;
  medicalRecordNumber?: string | null;
}

export function formatPatientBio(currentPatient?: PatientBio | null) {
  if (!currentPatient) return undefined;
  const parts: string[] = [];
  if (currentPatient.birthDate) {
    const dob = new Date(currentPatient.birthDate);
    if (!Number.isNaN(dob.getTime())) {
      const ageDiff = Date.now() - dob.getTime();
      const ageYears = Math.max(0, Math.floor(ageDiff / (365.25 * 24 * 60 * 60 * 1000)));
      if (ageYears > 0 && ageYears < 120) parts.push(`${ageYears} tahun`);
    }
  }
  if (currentPatient.gender === "FEMALE") parts.push("Perempuan");
  else if (currentPatient.gender === "MALE") parts.push("Laki-laki");
  if (currentPatient.medicalRecordNumber) {
    parts.push(`RM ${currentPatient.medicalRecordNumber}`);
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}
