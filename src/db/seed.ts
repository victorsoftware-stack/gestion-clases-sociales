import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import {
  db,
  closeDb,
  users,
  guardianStudents,
  academicPeriods,
  groups,
  groupEnrollments,
  thematicAxes,
  units,
  classSessions,
  sessionResources,
  timelineEvents,
  glossaryTerms,
  activities,
  rubricCriteria,
  submissions,
  submissionCriterionScores,
  gradeAuditLogs,
  debatePosts,
  attendanceRecords,
  pedagogicalObservations,
} from "./index";

export async function seedDatabase() {
  const existingAdmin = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@agora-sociales.edu"))
    .limit(1);

  if (existingAdmin.length > 0) {
    console.log("Database already seeded. Skipping.");
    return;
  }

  const passwordHash = await bcrypt.hash("Sociales2026!", 10);

  // 1. Users
  const [, teacher, student1, student2, student3, guardian] = await db
    .insert(users)
    .values([
      {
        email: "admin@agora-sociales.edu",
        passwordHash,
        fullName: "Dra. Sofía Mendoza",
        role: "admin",
        preferredLocale: "es",
      },
      {
        email: "docente@agora-sociales.edu",
        passwordHash,
        fullName: "Prof. Alejandro Restrepo",
        role: "teacher",
        preferredLocale: "es",
      },
      {
        email: "estudiante@agora-sociales.edu",
        passwordHash,
        fullName: "Camila Valencia",
        role: "student",
        preferredLocale: "es",
      },
      {
        email: "mateo@agora-sociales.edu",
        passwordHash,
        fullName: "Mateo Rojas",
        role: "student",
        preferredLocale: "es",
      },
      {
        email: "lucia@agora-sociales.edu",
        passwordHash,
        fullName: "Lucía Fernández",
        role: "student",
        preferredLocale: "en",
      },
      {
        email: "acudiente@agora-sociales.edu",
        passwordHash,
        fullName: "Carlos Valencia",
        role: "guardian",
        preferredLocale: "es",
      },
    ])
    .returning();

  await db.insert(guardianStudents).values({
    guardianId: guardian.id,
    studentId: student1.id,
    relationship: "Padre / Father",
  });

  // 2. Academic Periods
  const [period1] = await db
    .insert(academicPeriods)
    .values([
      {
        nameEs: "Periodo 1 · Formación Republicana y Territorio",
        nameEn: "Term 1 · Republican Formation & Territory",
        startDate: new Date("2026-02-01T00:00:00Z"),
        endDate: new Date("2026-05-15T23:59:59Z"),
        isActive: true,
        isClosed: false,
      },
      {
        nameEs: "Periodo 2 · Ciudadanía, Derechos y Economía",
        nameEn: "Term 2 · Citizenship, Rights & Economy",
        startDate: new Date("2026-05-16T00:00:00Z"),
        endDate: new Date("2026-08-30T23:59:59Z"),
        isActive: false,
        isClosed: false,
      },
    ])
    .returning();

  // 3. Groups
  const [group9A, group10A] = await db
    .insert(groups)
    .values([
      {
        code: "9A",
        gradeLevel: "9°",
        nameEs: "9°A · Ciencias Sociales Integradas",
        nameEn: "9th A · Integrated Social Sciences",
        teacherId: teacher.id,
        academicYear: 2026,
      },
      {
        code: "10A",
        gradeLevel: "10°",
        nameEs: "10°A · Ciencias Políticas y Económicas",
        nameEn: "10th A · Political & Economic Sciences",
        teacherId: teacher.id,
        academicYear: 2026,
      },
    ])
    .returning();

  await db.insert(groupEnrollments).values([
    { groupId: group9A.id, studentId: student1.id },
    { groupId: group9A.id, studentId: student2.id },
    { groupId: group9A.id, studentId: student3.id },
    { groupId: group10A.id, studentId: student1.id },
  ]);

  // 4. Thematic Axes
  const [axisHistory, axisGeo, axisCivics] = await db
    .insert(thematicAxes)
    .values([
      {
        slug: "history",
        nameEs: "Historia y Memoria",
        nameEn: "History & Memory",
        colorHex: "#b45309",
        iconName: "Landmark",
      },
      {
        slug: "geography",
        nameEs: "Geografía y Territorio",
        nameEn: "Geography & Territory",
        colorHex: "#047857",
        iconName: "Globe",
      },
      {
        slug: "civics",
        nameEs: "Democracia y Cívica",
        nameEn: "Democracy & Civics",
        colorHex: "#1d4ed8",
        iconName: "Scale",
      },
      {
        slug: "economics",
        nameEs: "Economía y Política",
        nameEn: "Economics & Politics",
        colorHex: "#7c3aed",
        iconName: "TrendingUp",
      },
      {
        slug: "peace",
        nameEs: "Cátedra de Paz y DDHH",
        nameEn: "Peace & Human Rights",
        colorHex: "#0f766e",
        iconName: "HeartHandshake",
      },
    ])
    .returning();

  // 5. Units
  const [unitHistory, unitGeo, unitCivics] = await db
    .insert(units)
    .values([
      {
        groupId: group9A.id,
        periodId: period1.id,
        axisId: axisHistory.id,
        titleEs: "Construcción de la Nación y Debates Constitucionales (s. XIX)",
        titleEn: "Nation Building & Constitutional Debates (19th Century)",
        competencyEs:
          "Analiza fuentes primarias sobre las tensiones entre centralismo y federalismo y su impacto en la organización territorial.",
        competencyEn:
          "Analyzes primary sources on tensions between centralism and federalism and their impact on territorial organization.",
        orderIndex: 1,
        isCompleted: false,
      },
      {
        groupId: group9A.id,
        periodId: period1.id,
        axisId: axisGeo.id,
        titleEs: "Geopolítica, Cuencas Hidrográficas y Ordenamiento Territorial",
        titleEn: "Geopolitics, Watersheds & Territorial Planning",
        competencyEs:
          "Interpreta mapas temáticos para explicar conflictos socioambientales y dinámicas regionales.",
        competencyEn:
          "Interprets thematic maps to explain socio-environmental conflicts and regional dynamics.",
        orderIndex: 2,
        isCompleted: false,
      },
      {
        groupId: group9A.id,
        periodId: period1.id,
        axisId: axisCivics.id,
        titleEs: "Estado Social de Derecho y Mecanismos de Participación",
        titleEn: "Social Rule of Law & Participation Mechanisms",
        competencyEs:
          "Evalúa el uso de mecanismos constitucionales como la tutela, el plebiscito y el cabildo abierto.",
        competencyEn:
          "Evaluates constitutional mechanisms such as writs of protection, plebiscites, and open town halls.",
        orderIndex: 3,
        isCompleted: false,
      },
    ])
    .returning();

  // 6. Class Sessions
  const [session1, session2] = await db
    .insert(classSessions)
    .values([
      {
        unitId: unitHistory.id,
        sessionDate: new Date("2026-02-10T13:00:00Z"),
        titleEs: "Centralismo vs. Federalismo: El dilema de la Primera República",
        titleEn: "Centralism vs. Federalism: The First Republic Dilemma",
        objectivesEs:
          "Comparar los proyectos políticos de Antonio Nariño y Camilo Torres mediante el análisis de actas y proclamas de 1811-1814.",
        objectivesEn:
          "Compare the political projects of Antonio Nariño and Camilo Torres through the analysis of 1811-1814 proclamations.",
        readingGuideEs:
          "1. Lee el fragmento del Acta de Federación de las Provincias Unidas.\n2. Identifica tres argumentos a favor de la autonomía regional.\n3. Contrasta con la postura centralista frente a la defensa militar.",
        readingGuideEn:
          "1. Read the excerpt from the Act of Federation of the United Provinces.\n2. Identify three arguments for regional autonomy.\n3. Contrast with the centralist stance on military defense.",
        modality: "in_person",
        createdBy: teacher.id,
      },
      {
        unitId: unitGeo.id,
        sessionDate: new Date("2026-02-17T13:00:00Z"),
        titleEs: "Cartografía Crítica: Fronteras, Ríos y Regiones Económicas",
        titleEn: "Critical Cartography: Borders, Rivers & Economic Regions",
        objectivesEs:
          "Comprender cómo las características geográficas moldearon las rutas comerciales y el poblamiento.",
        objectivesEn:
          "Understand how geographical features shaped trade routes and settlement patterns.",
        readingGuideEs:
          "Observa el mapa físico y ubica las tres cordilleras y los valles interandinos como ejes de integración o aislamiento.",
        readingGuideEn:
          "Examine the physical map and locate the three mountain ranges and inter-Andean valleys as axes of integration or isolation.",
        modality: "hybrid",
        createdBy: teacher.id,
      },
    ])
    .returning();

  await db.insert(sessionResources).values([
    {
      sessionId: session1.id,
      resourceType: "primary_source",
      titleEs: "Acta de Federación de las Provincias Unidas (1811) - Fragmento",
      titleEn: "Act of Federation of the United Provinces (1811) - Excerpt",
      url: "https://www.banrepcultural.org/biblioteca-virtual",
      sourceExcerpt:
        "«Cada provincia conservará su libertad, soberanía e independencia en todo aquello que no delegue expresamente al Congreso General.»",
    },
    {
      sessionId: session1.id,
      resourceType: "video",
      titleEs: "Documental: La Patria Boba y el debate constitucional",
      titleEn: "Documentary: The First Republic & Constitutional Debate",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    },
    {
      sessionId: session2.id,
      resourceType: "map",
      titleEs: "Atlas Histórico y Geográfico Interactivo",
      titleEn: "Interactive Historical & Geographical Atlas",
      url: "https://geoportal.igac.gov.co/",
    },
  ]);

  await db.insert(timelineEvents).values([
    {
      sessionId: session1.id,
      yearLabel: "1810",
      sortYear: 1810,
      titleEs: "Grito de Independencia en Santa Fe",
      titleEn: "Cry of Independence in Santa Fe",
      descriptionEs: "Instalación de la Junta Suprema de Gobierno el 20 de julio.",
      descriptionEn: "Installation of the Supreme Governing Junta on July 20.",
      location: "Bogotá",
    },
    {
      sessionId: session1.id,
      yearLabel: "1811",
      sortYear: 1811,
      titleEs: "Acta de Federación de las Provincias Unidas",
      titleEn: "Act of Federation of the United Provinces",
      descriptionEs: "Primer pacto federal que evidenció la tensión territorial.",
      descriptionEn: "First federal pact highlighting territorial tension.",
      location: "Tunja / Santa Fe",
    },
    {
      sessionId: session1.id,
      yearLabel: "1819",
      sortYear: 1819,
      titleEs: "Congreso de Angostura y Batalla de Boyacá",
      titleEn: "Congress of Angostura & Battle of Boyacá",
      descriptionEs: "Consolidación de la República de Colombia (Gran Colombia).",
      descriptionEn: "Consolidation of the Republic of Colombia (Gran Colombia).",
      location: "Boyacá",
    },
    {
      sessionId: session1.id,
      yearLabel: "1991",
      sortYear: 1991,
      titleEs: "Constitución Política de 1991",
      titleEn: "1991 Political Constitution",
      descriptionEs: "Consagración del Estado Social de Derecho y la descentralización.",
      descriptionEn: "Enshrinement of the Social Rule of Law and decentralization.",
      location: "Bogotá",
    },
  ]);

  await db.insert(glossaryTerms).values([
    {
      unitId: unitHistory.id,
      termEs: "Federalismo",
      termEn: "Federalism",
      definitionEs:
        "Sistema político donde las provincias o estados conservan autonomía legislativa y administrativa bajo un pacto nacional.",
      definitionEn:
        "Political system where provinces or states retain legislative and administrative autonomy under a national pact.",
    },
    {
      unitId: unitHistory.id,
      termEs: "Soberanía",
      termEn: "Sovereignty",
      definitionEs:
        "Autoridad suprema del poder público que reside en el pueblo o la nación sin subordinación externa.",
      definitionEn:
        "Supreme public authority residing in the people or nation without external subordination.",
    },
    {
      unitId: unitCivics.id,
      termEs: "Estado Social de Derecho",
      termEn: "Social Rule of Law",
      definitionEs:
        "Modelo estatal que garantiza derechos fundamentales y promueve activamente la justicia social y la equidad.",
      definitionEn:
        "State model that guarantees fundamental rights and actively promotes social justice and equity.",
    },
  ]);

  // 7. Activities & Rubrics
  const [essayActivity, debateActivity] = await db
    .insert(activities)
    .values([
      {
        sessionId: session1.id,
        unitId: unitHistory.id,
        groupId: group9A.id,
        activityType: "essay",
        titleEs: "Ensayo Crítico: ¿Centralismo o Federalismo para 1811?",
        titleEn: "Critical Essay: Centralism or Federalism for 1811?",
        instructionsEs:
          "Redacta un ensayo de 400-600 palabras defendiendo una postura histórica con base en al menos dos fuentes primarias vistas en clase.",
        instructionsEn:
          "Write a 400-600 word essay defending a historical stance based on at least two primary sources reviewed in class.",
        dueDate: new Date("2026-12-30T23:59:59Z"),
        allowLate: true,
        allowResubmission: true,
        maxScore: "5.00",
        passingScore: "3.00",
        createdBy: teacher.id,
      },
      {
        sessionId: session2.id,
        unitId: unitGeo.id,
        groupId: group9A.id,
        activityType: "debate",
        titleEs: "Foro de Debate: Descentralización y Autonomía Regional Hoy",
        titleEn: "Debate Forum: Decentralization & Regional Autonomy Today",
        instructionsEs:
          "Publica tu argumento principal y responde constructivamente al aporte de un compañero usando conceptos geográficos y cívicos.",
        instructionsEn:
          "Post your main argument and respond constructively to a classmate's post using geographical and civic concepts.",
        dueDate: new Date("2026-12-28T23:59:59Z"),
        allowLate: true,
        allowResubmission: true,
        maxScore: "5.00",
        passingScore: "3.00",
        createdBy: teacher.id,
      },
    ])
    .returning();

  const [crit1, crit2, crit3] = await db
    .insert(rubricCriteria)
    .values([
      {
        activityId: essayActivity.id,
        nameEs: "Argumentación Histórica",
        nameEn: "Historical Argumentation",
        descriptionEs: "Claridad de la tesis y coherencia lógica en los argumentos.",
        descriptionEn: "Clarity of thesis and logical coherence of arguments.",
        weightPercent: "40.00",
        orderIndex: 1,
      },
      {
        activityId: essayActivity.id,
        nameEs: "Manejo de Fuentes Primarias",
        nameEn: "Primary Source Analysis",
        descriptionEs: "Uso pertinente y contextualizado de documentos de época.",
        descriptionEn: "Relevant and contextualized use of period documents.",
        weightPercent: "35.00",
        orderIndex: 2,
      },
      {
        activityId: essayActivity.id,
        nameEs: "Ubicación Espacio-Temporal",
        nameEn: "Spatio-Temporal Context",
        descriptionEs: "Precisión en fechas, lugares y actores históricos.",
        descriptionEn: "Accuracy in dates, places, and historical actors.",
        weightPercent: "25.00",
        orderIndex: 3,
      },
    ])
    .returning();

  // 8. Sample Submission & Grade Audit
  const [sub1] = await db
    .insert(submissions)
    .values({
      activityId: essayActivity.id,
      studentId: student1.id,
      contentText:
        "En 1811, el proyecto federalista respondía a la diversidad geográfica de las provincias, aunque dificultó la defensa coordinada ante la reconquista.",
      externalUrl: "https://docs.google.com/document/d/example-ensayo-camila",
      status: "graded",
      totalScore: "4.45",
      teacherFeedback:
        "Excelente contraste entre el Acta de Federación y los retos militares de la época. Refuerza la citación directa.",
      gradedBy: teacher.id,
      gradedAt: new Date("2026-02-14T16:00:00Z"),
    })
    .returning();

  await db.insert(submissionCriterionScores).values([
    {
      submissionId: sub1.id,
      criterionId: crit1.id,
      score: "4.50",
      comment: "Tesis muy bien estructurada.",
    },
    {
      submissionId: sub1.id,
      criterionId: crit2.id,
      score: "4.30",
      comment: "Buen uso del Acta de 1811.",
    },
    {
      submissionId: sub1.id,
      criterionId: crit3.id,
      score: "4.60",
      comment: "Excelente contextualización.",
    },
  ]);

  await db.insert(gradeAuditLogs).values({
    submissionId: sub1.id,
    changedBy: teacher.id,
    previousScore: null,
    newScore: "4.45",
    reason: "Calificación inicial por rúbrica ponderada (40%/35%/25%).",
  });

  // 9. Debate Posts
  const [rootPost] = await db
    .insert(debatePosts)
    .values({
      activityId: debateActivity.id,
      authorId: student1.id,
      content:
        "La descentralización fiscal permite que los municipios atiendan necesidades locales con mayor pertinencia territorial, pero requiere control ciudadano.",
      participationPoints: "1.00",
    })
    .returning();

  await db.insert(debatePosts).values({
    activityId: debateActivity.id,
    authorId: student2.id,
    parentId: rootPost.id,
    content:
      "Concuerdo con Camila; además, las veedurías ciudadanas y los cabildos abiertos fortalecen esa transparencia territorial.",
    participationPoints: "0.80",
  });

  // 10. Attendance & Pedagogical Observations
  await db.insert(attendanceRecords).values([
    {
      sessionId: session1.id,
      studentId: student1.id,
      status: "present",
      participationPoints: "1.00",
      notes: "Participación destacada en análisis de fuentes.",
      recordedBy: teacher.id,
    },
    {
      sessionId: session1.id,
      studentId: student2.id,
      status: "late",
      participationPoints: "0.50",
      notes: "Llegó 10 minutos tarde.",
      recordedBy: teacher.id,
    },
    {
      sessionId: session1.id,
      studentId: student3.id,
      status: "present",
      participationPoints: "0.80",
      recordedBy: teacher.id,
    },
  ]);

  await db.insert(pedagogicalObservations).values({
    studentId: student1.id,
    groupId: group9A.id,
    authorId: teacher.id,
    category: "commendation",
    title: "Liderazgo en debate histórico",
    description:
      "Camila demostró alta capacidad para conectar fuentes primarias del siglo XIX con problemáticas territoriales actuales.",
  });

  console.log("Seed completed successfully!");
}

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      await closeDb();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seed error:", err);
      await closeDb();
      process.exit(1);
    });
}
