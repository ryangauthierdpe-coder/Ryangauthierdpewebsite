// FAA AC 61-65K, Appendix A. Sample text reproduced as published.
export const commercialSamplePdf = 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_61-65K.pdf';

export const commercialSamples = {
  'A.1': ['Practical test prerequisites', '§ 61.39(a)(6)(i) and (ii)',
    'I certify that [First name, MI, Last name] has received and logged training time within 2 calendar months preceding the month of application in preparation for the practical test and they are prepared for the required practical test for the issuance of [applicable] certificate.'],
  'A.2': ['Review of knowledge test deficiencies (if applicable)', '§ 61.39(a)(6)(iii)',
    'I certify that [First name, MI, Last name] has demonstrated satisfactory knowledge of the subject areas in which they were deficient on the [applicable] airman knowledge test.'],
  'A.38': ['Commercial aeronautical knowledge test', '§§ 61.35(a)(1), 61.123(c), and 61.125',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR § 61.125. I have determined that they are prepared for the [name of] knowledge test.'],
  'A.39': ['Commercial flight proficiency and practical test recommendation', '§§ 61.123(e), 61.127, and 61.129',
    'I certify that [First name, MI, Last name] has received the required training of 14 CFR §§ 61.127 and 61.129. I have determined that they are prepared for the [name of] practical test.'],
  'A.72': ['PIC in a complex airplane', '§ 61.31(e)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(e) in a [M/M] complex airplane. I have determined that they are proficient in the operation and systems of a complex airplane.'],
  'A.73': ['PIC in a high-performance airplane', '§ 61.31(f)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(f) in a [M/M] high-performance airplane. I have determined that they are proficient in the operation and systems of a high-performance airplane.'],
  'A.74': ['PIC in a qualifying pressurized aircraft', '§ 61.31(g)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(g) in a [M/M] pressurized aircraft. I have determined that they are proficient in the operation and systems of a pressurized aircraft.'],
  'A.75': ['PIC in a tailwheel airplane', '§ 61.31(i)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training of 14 CFR § 61.31(i) in a [M/M] of tailwheel airplane. I have determined that they are proficient in the operation of a tailwheel airplane.'],
  'A.76': ['Solo PIC without the appropriate category or class rating (if applicable)', '§ 61.31(d)(2)',
    'I certify that [First name, MI, Last name] has received the training as required by 14 CFR § 61.31(d)(2) to serve as a pilot in command in a [specific category and class] of aircraft. I have determined that they are prepared to solo that [M/M] aircraft. Limitations: [optional].'],
  'A.77': ['Retesting following failure', '§ 61.49',
    'I certify that [First name, MI, Last name] has received the additional [flight and/or ground, as appropriate] training as required by 14 CFR § 61.49. I have determined that they are proficient to pass the [name of] knowledge/practical test.'],
  'A.78': ['Additional aircraft category or class rating', '§ 61.63(b) or (c)',
    'I certify that [First name, MI, Last name], [grade of pilot certificate], [certificate number], has received the required training for an additional [aircraft category/class rating]. I have determined that they are prepared for the [name of] practical test for the addition of a [name of specific aircraft category/class/type] type rating.'],
} as const;
