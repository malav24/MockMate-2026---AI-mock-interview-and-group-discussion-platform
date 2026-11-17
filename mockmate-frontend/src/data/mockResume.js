/**
 * Sample output of the (future) resume analysis endpoint.
 * In live mode this comes from the resume parser service (text extraction + Gemini).
 */
export const MOCK_RESUME_ANALYSIS = {
  headline: 'Final-year Civil Engineering student · site & structural focus',
  summary:
    'Final-year Civil Engineering student with a summer internship on a residential construction site and a strong academic record in structural analysis. Comfortable with AutoCAD and STAAD.Pro, and has led a two-member team on a sustainable-materials project.',
  skills: {
    technical: ['Structural analysis', 'Concrete technology', 'Surveying', 'Estimation & costing'],
    tools: ['AutoCAD', 'STAAD.Pro', 'MS Project', 'Excel'],
    soft: ['Site coordination', 'Team leadership', 'Report writing'],
  },
  projects: [
    {
      name: 'Fly-ash bricks for low-cost housing',
      description: 'Compared compressive strength and cost of fly-ash bricks against clay bricks.',
      stack: ['Lab testing', 'Cost analysis'],
    },
    {
      name: 'G+3 residential building design',
      description: 'Analysed and designed a G+3 RCC frame structure as a semester project.',
      stack: ['STAAD.Pro', 'AutoCAD'],
    },
  ],
  experience: [
    { role: 'Site Engineering Intern', organisation: 'Residential builder, Vadodara', period: 'May–Jun 2026' },
  ],
  education: 'B.Tech Civil Engineering, Navrachana University (2023–2027)',
  suggestedFocus: [
    'Expect questions on your fly-ash brick testing results',
    'Revise one-way vs two-way slab design basics',
    'Prepare a site-safety example from your internship',
  ],
};
