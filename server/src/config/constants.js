export const DOCUMENT_CATEGORIES = {
  IDENTITY: {
    key: 'IDENTITY',
    label: 'Identity documents',
    description: 'Aadhaar replica, PAN card, Passport, Voter ID'
  },
  EDUCATIONAL: {
    key: 'EDUCATIONAL',
    label: 'Educational certificates',
    description: 'Degree certificates, Marksheets, Transcripts'
  },
  DRIVING_LICENCE: {
    key: 'DRIVING_LICENCE',
    label: 'Driving licence (dummy)',
    description: 'Simulated Driving Licence & vehicle records'
  },
  OTHER: {
    key: 'OTHER',
    label: 'Other documents',
    description: 'General personal records and utility files'
  }
};

export const CATEGORY_KEYS = Object.keys(DOCUMENT_CATEGORIES);

export const VERIFICATION_STATUS = {
  UNVERIFIED: 'UNVERIFIED',
  VERIFIED: 'VERIFIED'
};

export const ALLOWED_MIME_TYPES = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png']
};
