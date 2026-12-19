/**
 * ============================================================================
 * AbdoHany.Files — Open Academic Data Architecture (js/data.js)
 * ============================================================================
 * كلية العلوم - قسم علوم الحاسب | جامعة طنطا
 *
 * هذا الملف مصمم ليكون مفتوحاً وقابلاً للتوسيع بدون أي قيود ثابتة:
 * - يمكنك إضافة أي عدد من الفرق الدراسية في `levels`.
 * - يمكنك إضافة أي عدد من الفصول الدراسية في `terms` (مثل: الترم الصيفي أو المسار العام).
 * - يمكنك إضافة أي عدد من المواد في `subjects` وربطها بـ `levelId` و `termId`.
 * - كل مادة تحتوي على مصفوفة مفتوحة `sections` (شرح، بنك أسئلة، امتحانات سابقة، عملي، مراجعة، أو أي قسم مخصص).
 * - كل قسم يحتوي على مصفوفة `items` لأي نوع من الملفات (pdf, link, repo, video).
 *
 * ملاحظة: يمكنك استخدام أداة الإدارة المحلية (زر `</>_Admin` في الفوتر)
 * لتوليد عناصر جديدة ونسخ الكود الجاهز ولصقه هنا مباشرة.
 * ============================================================================
 */

window.ACADEMIC_DATA = {
  meta: {
    brandName: "AbdoHany.Files",
    university: "علوم طنطا — CS",
    defaultLevelId: "level-2",
    defaultTermId: "term-1",
    brandLogoUrl: "./LOGO.PNG", // رابط أو مسار SVG/PNG للشعار المخصص (يُترك فارغاً لعرض شعار </> الافتراضي)
    faviconUrl: "", // رابط Favicon (يرث brandLogoUrl أو الشعار الافتراضي عند تركه فارغاً)
    appleTouchIconUrl: "", // رابط Apple Touch Icon (يرث brandLogoUrl أو الشعار الافتراضي عند تركه فارغاً)
    whatsappGroupUrl: "https://chat.whatsapp.com/DMFsgwXRmkFDKT7rt39YwY", // ضع رابط جروب الواتساب الرسمي للتحديثات هنا
    telegramUrl: "", // رابط قناة أو جروب تيليجرام الرسمي
    youtubeUrl: "https://www.youtube.com/@AbdoHanyFiles", // رابط قناة يوتيوب للشروحات
    githubUrl: "", // رابط حساب أو مستودع GitHub الرسمي
    reportContactUrl: "", // رابط التواصل للإبلاغ عن الأخطاء أو الاستفسارات
    studyTips: [
      "اكتب الكود بإيدك أول ما تفهم الفكرة — القراية لوحدها في البرمجة بتطير.",
      "المذكرات الكبيرة (زي الـ 61 صفحة) قسّمها على 3 جلسات Pomodoro عشان متفصلش.",
      "ابدأ حل امتحانات السنين اللي فاتت بعد ما تلم حوالي 70% من المنهج عشان تلقط شكل الأسئلة.",
      "ماتقراش وخلاص؛ اعمل ملخص سريع أو رسمة بإيدك لكل خوارزمية أو Data Structure.",
      "ده مجهود طلابي مساعد جنب المحاضرات والسكاشن، مش بديل عن الحضور طبعاً."
    ]
  },

  /**
   * التحديثات والإشعارات (Notifications Feed)
   * يمكن إضافة أي عدد من التحديثات، كل تحديث يحتوي على:
   * - id: معرف فريد
   * - title: عنوان التحديث
   * - body: نص التحديث (اختياري)
   * - levelId: مستوى محدد أو "all" لكل المستويات
   * - badge: شارة مثل "تحديث جديد" أو "هام"
   * - image: رابط صورة (اختياري)
   * - createdAt: تاريخ الإنشاء بصيغة ISO أو نصية
   * - readBy: مصفوفة userIds الذين قرأوا التحديث (للإدارة الداخلية)
   */
  updates: [
    {
      id: "update-1",
      title: "📚 إضافة ملفات جديدة للمستوى الثاني - الترم الأول",
      body: "تم رفع مذكرة البرمجة المتقدمة (61 صفحة) وبنك أسئلة التتبع (120 سؤال) وقسم عملي جديد.",
      levelId: "level-2",
      badge: "محتوى جديد",
      image: null,
      createdAt: "2026-12-10",
      readBy: []
    },
    {
      id: "update-2",
      title: "🎓 جدول امتحانات الفاينال للفصل الدراسي الأول",
      body: "برمجة متقدمة: 18 يناير | هياكل البيانات: 23 يناير | المنطق الرقمي: 25 يناير",
      levelId: "all",
      badge: "هام جداً",
      image: null,
      createdAt: "2026-12-08",
      readBy: []
    },
    {
      id: "update-3",
      title: "🔧 تحديث: إضافة مسار مهارات التطوير (Git/GitHub)",
      body: "مسار جديد تحت 'مسار عام ومهارات' يحتوي على شيت أوامر Git الأساسي والمراجع العملية.",
      levelId: "general-track",
      badge: "مسار جديد",
      image: null,
      createdAt: "2026-12-01",
      readBy: []
    },
    {
      id: "update-4",
      title: "📝 تنويه: رابط قناة التليجرام تم تحديثه",
      body: "يمكنك الانضمام من قسم 'المزيد' للتواصل مع زملائك والحصول على التحديثات أول بأول.",
      levelId: "all",
      badge: "تنويه",
      image: null,
      createdAt: "2026-11-28",
      readBy: []
    },
    {
      id: "update-5",
      title: "📖 مراجعة شاملة: ليلة امتحان هياكل البيانات",
      body: "تم إضافة مقارنة شاملة لكل هياكل البيانات مع جداول Big-O وخوارزميات BFS/DFS.",
      levelId: "level-2",
      badge: "مراجعة",
      image: null,
      createdAt: "2026-12-05",
      readBy: []
    }
  ],

  /**
   * الفرق الدراسية والمسارات المتاحة (مفتوحة للتوسيع)
   */
  levels: [
    {
      id: "level-1",
      name: "المستوى الأول",
      shortName: "Level 01",
      code: "L1",
      description: "أساسيات الحاسب والبرمجة والرياضيات التأسيسية"
    },
    {
      id: "level-2",
      name: "المستوى الثاني",
      shortName: "Level 02",
      code: "L2",
      description: "هياكل البيانات، البرمجة الكائنية، وتطوير البرامج"
    },
    {
      id: "level-3",
      name: "المستوى الثالث",
      shortName: "Level 03",
      code: "L3",
      description: "الخوارزميات، أنظمة التشغيل، وقواعد البيانات"
    },
    {
      id: "level-4",
      name: "المستوى الرابع",
      shortName: "Level 04",
      code: "L4",
      description: "الذكاء الاصطناعي، المترجمات، ومشاريع التخرج"
    },
    {
      id: "general-track",
      name: "مسار عام ومهارات",
      shortName: "CS Track",
      code: "CS+",
      description: "مراجع عامة، Git/Linux، وتأهيل سوق العمل"
    }
  ],

  /**
   * الفصول الدراسية (مفتوحة لإضافة ترم صيفي أو مسار ممتد)
   */
  terms: [
    {
      id: "term-1",
      name: "الترم الأول",
      code: "T1"
    },
    {
      id: "term-2",
      name: "الترم الثاني",
      code: "T2"
    },
    {
      id: "summer",
      name: "الفصل الصيفي",
      code: "SUM"
    }
  ],

  /**
   * المواد الدراسية — كل مادة مرتبطة بـ levelId و termId وتضم مصفوفة sections مفتوحة
   */
  subjects: [
    // =========================================================================
    // الفرقة الثانية - الترم الأول (الافتراضي)
    // =========================================================================
    {
      id: "l2-t1-programming",
      levelId: "level-2",
      termId: "term-1",
      code: "CS-201",
      name: "البرمجة المتقدمة (Programming)",
      instructor: "CS — علوم طنطا",
      description:
        "شرح عملي لـ OOP، Pointers، Memory، والملفات في C++ مع أمثلة وتطبيقات.",
      accent: "#1E3A8A",
      sections: [
        {
          id: "sec-explain-prog",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "prog-study-guide-61",
              order: 1,
              title: "Programming - Study Guide (61 pages)",
              description:
                "الدليل الدراسي الشامل لمادة البرمجة: يشرح الفصول الأساسية من البدايات، الدوال، المؤشرات، الكلاسات، الوراثة، وتعدد الأشكال مع أمثلة محلولة ومقارنات مركزة.",
              itemType: "pdf",
              pages: 61,
              fileSize: "4.8 MB",
              updatedAt: "2026-12-10",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Study Guide", "OOP", "C++", "Pointers", "61 Pages", "شامل"],
              badge: "الأكثر تحميلاً",
              image: null
            },
            {
              id: "prog-oop-cheatsheet",
              order: 2,
              title: "ملخص سريع: OOP Concepts & UML Mapping",
              description:
                "ورقة مراجعة مركزة للفروقات بين Encapsulation, Inheritance, Polymorphism, Abstraction مع أمثلة كود مختصرة.",
              itemType: "pdf",
              pages: 12,
              fileSize: "1.4 MB",
              updatedAt: "2026-11-15",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["OOP", "UML", "ملخص", "CheatSheet"],
              badge: "ملخص سريع",
              image: null
            }
          ]
        },
        {
          id: "sec-qbank-prog",
          title: "حل / بنك أسئلة",
          type: "حل / بنك أسئلة",
          items: [
            {
              id: "prog-trace-output-bank",
              order: 1,
              title: "بنك أسئلة تتبع الكود (Trace the Output) — 120 سؤال",
              description:
                "تجميعة أسئلة الاختيار من متعدد وتتبع المخرجات على المؤشرات، الـ Constructors/Destructors، والـ Virtual Functions.",
              itemType: "pdf",
              pages: 28,
              fileSize: "2.2 MB",
              updatedAt: "2026-12-09",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Trace Output", "MCQ", "Pointers", "أسئلة محلولة"],
              badge: null,
              image: null
            }
          ]
        },
        {
          id: "sec-labs-prog",
          title: "عملي / Labs",
          type: "عملي / Labs",
          items: [
            {
              id: "prog-labs-repo",
              order: 1,
              title: "مستودع حلول سكاشن العملي (C++ Lab Solutions)",
              description:
                "كود السكاشن الأسبوعية مرتب حسب رقم المعمل مع تعليقات توضيحية وملفات الإدخال للاختبار.",
              itemType: "repo",
              pages: null,
              fileSize: "GitHub Repo",
              updatedAt: "2026-12-03",
              previewUrl: "https://github.com",
              downloadUrl: "https://github.com",
              tags: ["GitHub", "C++", "Labs", "Code"],
              badge: "كود عملي",
              image: null
            }
          ]
        },
        {
          id: "sec-exams-prog",
          title: "امتحانات سابقة",
          type: "امتحانات سابقة",
          items: [
            {
              id: "prog-midterm-archive",
              order: 1,
              title: "امتحانات الميدتيرم والفاينال (2022 - 2025) بالإجابات",
              description:
                "امتحانات سنين فاتت من علوم طنطا ومعاها حلولها.",
              itemType: "pdf",
              pages: 22,
              fileSize: "3.1 MB",
              updatedAt: "2026-11-20",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Midterm", "Final", "Tanta CS", "امتحانات"],
              badge: "مهم جداً",
              image: null
            }
          ]
        },
        {
          id: "sec-doctors-prog",
          title: "داتا الدكاترة والمحاضرات الرسمية",
          type: "داتا الدكاترة",
          items: [
            {
              id: "prog-doc-slides-oop",
              order: 1,
              title: "سلايدات المحاضرات الرسمية (Lectures 1 - 6)",
              description:
                "سلايدات الدكتور: مقدمة OOP، المؤشرات، الكلاسات، والوراثة.",
              itemType: "pdf",
              pages: 85,
              fileSize: "6.2 MB",
              updatedAt: "2026-12-05",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Slides", "Official", "داتا الدكاترة"],
              badge: "سلايدات رسمية",
              image: null
            },
            {
              id: "prog-doc-ref-book",
              order: 2,
              title: "المرجع المعتمد: C++ How to Program (Deitel)",
              description:
                "مرجع القسم للـ Pointers والـ Polymorphism.",
              itemType: "link",
              pages: null,
              fileSize: "مرجع خارجي",
              updatedAt: "2026-10-15",
              previewUrl: "https://en.cppreference.com/w/",
              downloadUrl: "https://en.cppreference.com/w/",
              tags: ["Reference", "C++", "مراجع"],
              badge: "مرجع رسمي",
              image: null
            }
          ]
        }
      ]
    },

    {
      id: "l2-t1-data-structures",
      levelId: "level-2",
      termId: "term-1",
      code: "CS-203",
      name: "هياكل البيانات (Data Structures)",
      instructor: "CS — علوم طنطا",
      description:
        "تحليل التعقيد الزمني (Big-O)، القوائم المتصلة، المكدسات والطوابير، الأشجار الثنائية، والمخططات.",
      accent: "#0D9488",
      sections: [
        {
          id: "sec-explain-ds",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "ds-notes-ch1-4",
              order: 1,
              title: "مذكرة هياكل البيانات: Complexity, Arrays & Linked Lists",
              description:
                "شرح بصري للـ Time/Space Complexity وتطبيقات الـ Singly & Doubly Linked Lists خطوة بخطوة.",
              itemType: "pdf",
              pages: 38,
              fileSize: "3.6 MB",
              updatedAt: "2026-11-24",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Big-O", "Linked List", "Complexity", "شروحات"],
              badge: "شرح منسق",
              image: null
            },
            {
              id: "ds-trees-visual",
              order: 2,
              title: "محاكاة تفاعلية: BST & AVL Trees Operations",
              description:
                "رابط أداة بصرية لمتابعة عمليات الإدراج والحذف والدوران في الأشجار الثنائية.",
              itemType: "video",
              pages: null,
              fileSize: "42 دقيقة",
              updatedAt: "2026-11-29",
              previewUrl: "https://visualgo.net/en/bst",
              downloadUrl: "https://visualgo.net/en/bst",
              tags: ["Trees", "BST", "AVL", "Visual"],
              badge: "تفاعلي",
              image: null
            }
          ]
        },
        {
          id: "sec-final-ds",
          title: "مراجعة نهائية",
          type: "مراجعة نهائية",
          items: [
            {
              id: "ds-final-recap",
              order: 1,
              title: "ليلة الامتحان — مقارنة شاملة لكل هياكل البيانات",
              description:
                "جدول مقارنات Big-O لجميع العمليات، تحويلات Infix/Postfix، وخوارزميات BFS و DFS.",
              itemType: "pdf",
              pages: 18,
              fileSize: "1.9 MB",
              updatedAt: "2026-12-05",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Final Review", "Stack", "Queue", "Graphs", "مراجعة"],
              badge: "ليلة الامتحان",
              image: null
            }
          ]
        },
        {
          id: "sec-qbank-ds",
          title: "حل / بنك أسئلة",
          type: "حل / بنك أسئلة",
          items: [] // مثال لقسم فارغ لعرض الـ Empty State النظيف
        }
      ]
    },

    {
      id: "l2-t1-discrete",
      levelId: "level-2",
      termId: "term-1",
      code: "MATH-205",
      name: "الرياضيات المتقطعة (Discrete Math)",
      instructor: "قسم الرياضيات وعلوم الحاسب",
      description:
        "المنطق الرياضي، طرق الإثبات، نظرية المجموعات، العلاقات، التباديل والتوافيق، ونظرية المخططات.",
      accent: "#4F46E5",
      sections: [
        {
          id: "sec-explain-disc",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "disc-logic-proofs",
              order: 1,
              title: "ملخص المنطق وطرق الإثبات (Logic & Proof Techniques)",
              description:
                "تبسيط جداول الصواب، الاستنتاج الرياضي (Mathematical Induction)، وقواعد الاستدلال.",
              itemType: "pdf",
              pages: 26,
              fileSize: "2.1 MB",
              updatedAt: "2026-11-18",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Logic", "Induction", "Proofs", "رياضيات متقطعة"],
              badge: null,
              image: null
            }
          ]
        },
        {
          id: "sec-exams-disc",
          title: "امتحانات سابقة",
          type: "امتحانات سابقة",
          items: [
            {
              id: "disc-sheets-solved",
              order: 1,
              title: "شيتات السكاشن محلولة بالكامل (Sheets 1 to 6)",
              description:
                "حلول نموذجية لجميع تمارين المنهج في العد والعلاقات ونظرية الأعداد.",
              itemType: "pdf",
              pages: 34,
              fileSize: "2.9 MB",
              updatedAt: "2026-12-02",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Sheets", "Combinatorics", "Relations", "شيتات"],
              badge: "محلول",
              image: null
            }
          ]
        }
      ]
    },

    {
      id: "l2-t1-digital-logic",
      levelId: "level-2",
      termId: "term-1",
      code: "CS-207",
      name: "التصميم المنطقي (Digital Logic Design)",
      instructor: "CS — علوم طنطا",
      description:
        "أنظمة العد، الجبر البولياني، خرائط كارنوف (K-Map)، الدوائر التوافقية والتتابعية.",
      accent: "#0284C7",
      sections: [
        {
          id: "sec-explain-dld",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "dld-kmap-guide",
              order: 1,
              title: "دليل خرائط كارنوف وتبسيط الدوائر (K-Map & Flip-Flops)",
              description:
                "أمثلة متدرجة من 3 و4 متغيرات، Multiplexers، والـ JK / D Flip-Flops.",
              itemType: "pdf",
              pages: 29,
              fileSize: "3.0 MB",
              updatedAt: "2026-11-27",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["K-Map", "Boolean", "Flip-Flop", "Logic"],
              badge: "شامل",
              image: null
            }
          ]
        }
      ]
    },

    // =========================================================================
    // الفرقة الثانية - الترم الثاني
    // =========================================================================
    {
      id: "l2-t2-algorithms",
      levelId: "level-2",
      termId: "term-2",
      code: "CS-202",
      name: "تحليل وتصميم الخوارزميات (Algorithms)",
      instructor: "CS — علوم طنطا",
      description:
        "Divide & Conquer، Greedy Algorithms، Dynamic Programming، وخوارزميات أقصر مسار.",
      accent: "#0D9488",
      sections: [
        {
          id: "sec-explain-algo",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "algo-dp-patterns",
              order: 1,
              title: "مدخل عملي للبرمجة الديناميكية (Dynamic Programming)",
              description:
                "شرح Memoization و Tabulation على مسائل Knapsack و LCS و Fibonacci.",
              itemType: "pdf",
              pages: 24,
              fileSize: "2.3 MB",
              updatedAt: "2026-10-10",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["DP", "Greedy", "Recursion", "Algorithms"],
              badge: "مبسط",
              image: null
            }
          ]
        }
      ]
    },

    // =========================================================================
    // الفرقة الأولى - الترم الأول
    // =========================================================================
    {
      id: "l1-t1-intro-cs",
      levelId: "level-1",
      termId: "term-1",
      code: "CS-101",
      name: "مقدمة في علوم الحاسب (Intro to CS)",
      instructor: "CS — علوم طنطا",
      description:
        "معمارية الحاسب الأساسية، الأنظمة العددية، الخرائط الانسيابية، ومبادئ حل المشكلات.",
      accent: "#1E3A8A",
      sections: [
        {
          id: "sec-explain-cs101",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "cs101-number-systems",
              order: 1,
              title: "أساسيات الأنظمة العددية والتحويلات (Binary / Hex)",
              description:
                "شرح التحويل بين الأنظمة العددية والتمثيل الثنائي للأعداد السالبة (Two's Complement).",
              itemType: "pdf",
              pages: 19,
              fileSize: "1.6 MB",
              updatedAt: "2026-11-12",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Binary", "Hex", "Architecture", "سنة أولى"],
              badge: "أساسيات",
              image: null
            }
          ]
        }
      ]
    },

    // =========================================================================
    // الفرقة الثالثة - الترم الأول
    // =========================================================================
    {
      id: "l3-t1-os",
      levelId: "level-3",
      termId: "term-1",
      code: "CS-301",
      name: "نظم التشغيل (Operating Systems)",
      instructor: "CS — علوم طنطا",
      description:
        "إدارة العمليات (Processes & Threads)، الجدولة، التزامن والـ Deadlocks، وإدارة الذاكرة الافتراضية.",
      accent: "#1E3A8A",
      sections: [
        {
          id: "sec-explain-os",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "os-scheduling-guide",
              order: 1,
              title: "ملخص خوارزميات جدولة المعالج (CPU Scheduling & Deadlocks)",
              description:
                "مسائل محلولة على FCFS, SJF, Round Robin و Banker's Algorithm.",
              itemType: "pdf",
              pages: 32,
              fileSize: "2.8 MB",
              updatedAt: "2026-11-22",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["CPU Scheduling", "Deadlock", "Semaphores", "OS"],
              badge: "شامل",
              image: null
            }
          ]
        },
        {
          id: "sec-labs-os",
          title: "عملي / Labs",
          type: "عملي / Labs",
          items: [
            {
              id: "os-linux-bash",
              order: 1,
              title: "دليل أوامر Linux & Shell Scripting للمعمل",
              description:
                "أهم الأوامر وإدارة العمليات والصلاحيات وكتابة سكريبتات Bash الأساسية.",
              itemType: "link",
              pages: 14,
              fileSize: "Web Guide",
              updatedAt: "2026-11-30",
              previewUrl: "https://tldp.org/LDP/Bash-Beginners-Guide/html/",
              downloadUrl: "https://tldp.org/LDP/Bash-Beginners-Guide/html/",
              tags: ["Linux", "Bash", "Shell", "عملي"],
              badge: "مرجع عملي",
              image: null
            }
          ]
        }
      ]
    },

    // =========================================================================
    // الفرقة الرابعة - الترم الأول
    // =========================================================================
    {
      id: "l4-t1-ai",
      levelId: "level-4",
      termId: "term-1",
      code: "CS-401",
      name: "الذكاء الاصطناعي (Artificial Intelligence)",
      instructor: "CS — علوم طنطا",
      description:
        "خوارزميات البحث الذكية (A*, Minimax)، تمثيل المعرفة، ومبادئ التعلم الآلي.",
      accent: "#0D9488",
      sections: [
        {
          id: "sec-explain-ai",
          title: "شرح ومذكرات",
          type: "شرح",
          items: [
            {
              id: "ai-search-heuristics",
              order: 1,
              title: "مذكرة خوارزميات البحث (Informed Search & Alpha-Beta Pruning)",
              description:
                "أمثلة محلولة على A* Search و Alpha-Beta Pruning في ألعاب البحث.",
              itemType: "pdf",
              pages: 27,
              fileSize: "2.5 MB",
              updatedAt: "2026-11-26",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["A*", "Minimax", "Heuristics", "AI"],
              badge: "مراجعة",
              image: null
            }
          ]
        }
      ]
    },

    // =========================================================================
    // مسار عام ومهارات - الترم الأول
    // =========================================================================
    {
      id: "gen-t1-git-tools",
      levelId: "general-track",
      termId: "term-1",
      code: "DEV-100",
      name: "أدوات المطور و Git / GitHub",
      instructor: "مسار إضافي لطلاب علوم الحاسب",
      description:
        "Git وGitHub وتظبيط شغلك وبورتفوليو الكود.",
      accent: "#0D9488",
      sections: [
        {
          id: "sec-custom-roadmap",
          title: "خارطة طريق ومصادر",
          type: "خارطة طريق",
          items: [
            {
              id: "git-quickstart-sheet",
              order: 1,
              title: "Git & GitHub Essential Commands Cheatsheet",
              description:
                "أهم الأوامر اليومية للـ Commit, Branch, Merge, Pull Request وحل التعارضات.",
              itemType: "pdf",
              pages: 8,
              fileSize: "920 KB",
              updatedAt: "2026-12-01",
              previewUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              downloadUrl:
                "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
              tags: ["Git", "GitHub", "Workflow", "أدوات"],
              badge: "مسار عام",
              image: null
            }
          ]
        }
      ]
    }
  ],

  /**
   * صفحات أقسام مخصصة يضيفها الأدمن خارج الافتراضيات الثلاث (الملفات، الاختبارات، داتا الدكاترة)
   */
  customPages: [],

  /**
   * عدادات الامتحانات الرسمية
   */
  examCountdowns: [
    {
      id: "exam-cs201-final",
      title: "امتحان الفاينال — البرمجة المتقدمة (CS-201)",
      subjectName: "البرمجة المتقدمة (Programming)",
      levelId: "level-2",
      termId: "term-1",
      examDate: "2027-01-18T09:00:00",
      location: "مدرج 2 — كلية العلوم"
    },
    {
      id: "exam-cs203-final",
      title: "امتحان الفاينال — هياكل البيانات (CS-203)",
      subjectName: "هياكل البيانات (Data Structures)",
      levelId: "level-2",
      termId: "term-1",
      examDate: "2027-01-23T09:00:00",
      location: "مدرج 1 — كلية العلوم"
    }
  ],

  /**
   * جدول المحاضرات والسكاشن والمواعيد المهمة
   */
  schedules: [
    {
      id: "sch-1",
      day: "الأحد",
      time: "10:00 ص - 12:00 م",
      title: "محاضرة البرمجة المتقدمة (C++ OOP)",
      subjectName: "البرمجة المتقدمة",
      levelId: "level-2",
      termId: "term-1",
      type: "محاضرة",
      location: "مدرج 3"
    },
    {
      id: "sch-2",
      day: "الثلاثاء",
      time: "12:00 م - 02:00 م",
      title: "سكشن عملي هياكل البيانات",
      subjectName: "هياكل البيانات",
      levelId: "level-2",
      termId: "term-1",
      type: "سكشن عملي",
      location: "معمل الحاسب B"
    },
    {
      id: "sch-3",
      day: "الخميس",
      time: "09:00 ص - 11:00 ص",
      title: "مراجعة ما قبل الميدتيرم وحل شيتات",
      subjectName: "البرمجة المتقدمة",
      levelId: "level-2",
      termId: "term-1",
      type: "مراجعة",
      location: "أونلاين / القاعة الرئيسية"
    }
  ],

  /**
   * الأسئلة الشائعة
   */
  faqItems: [
    {
      id: "faq-1",
      q: "هل تغني ملفات AbdoHany.Files عن حضور المحاضرات أو السكاشن؟",
      a: "لأ طبعاً، دي مجرد حاجة مساعدة تلم بيها الدنيا وتراجع بسرعة، لكن الأساس هو المحاضرات وداتا الدكاترة."
    },
    {
      id: "faq-2",
      q: "كيف أستخدم قائمة مهامي للمنافسة في لوحة المتصدرين؟",
      a: "دوس (+ أضف لمهامي) على الملفات اللي بتذاكرها وسجّل دخولك. الترتيب بيتحسب بنسبة الإنجاز، ولو عايز تخفي اسمك ظبطها من الخصوصية في أي وقت."
    },
    {
      id: "faq-3",
      q: "وجدت خطأ مطبعياً أو رابطاً لا يعمل، كيف أبلّغ عنه؟",
      a: "من جوه معاينة الملف دوس (بلّغ عن غلطة أو سؤال)، أو ابعت من (المزيد ← أسئلة وبلاغات)."
    }
  ]
};

/**
 * ============================================================================
 * Centralized Brand Assets & Runtime Override Helper
 * ============================================================================
 */
(function (global) {
  const DEFAULT_SVG =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">' +
        '<stop offset="0%" stop-color="#1E3A8A"/>' +
        '<stop offset="100%" stop-color="#0D9488"/>' +
        "</linearGradient></defs>" +
        '<rect width="64" height="64" rx="16" fill="url(#g)"/>' +
        '<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="monospace" font-weight="700" font-size="25">&lt;/&gt;</text>' +
      "</svg>"
    );

  function sanitizeBrandUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(javascript|vbscript):/i.test(raw)) return "";
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon)(;base64|,)/i.test(raw)) {
      return raw;
    }
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^(\.\/|\/)?[a-z0-9_\-./]+(\?[a-z0-9_=&%-]*)?$/i.test(raw)) return raw;
    return "";
  }

  function upsertHeadLink(id, rel, href, type) {
    if (typeof document === "undefined" || !document.head) return;
    let link = document.getElementById(id) || document.querySelector(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.id = id;
    if (type) link.type = type;
    else link.removeAttribute("type");
    link.href = href;
  }

  function applySiteBranding(meta = {}) {
    if (typeof document === "undefined") return;
    const brandName = meta.brandName || "AbdoHany.Files";
    const logoUrl = sanitizeBrandUrl(meta.brandLogoUrl);
    const faviconUrl = sanitizeBrandUrl(meta.faviconUrl) || logoUrl || DEFAULT_SVG;
    const appleIconUrl = sanitizeBrandUrl(meta.appleTouchIconUrl) || logoUrl || DEFAULT_SVG;

    const favType = faviconUrl.startsWith("data:image/svg+xml") || /\.svg(\?|$)/i.test(faviconUrl)
      ? "image/svg+xml"
      : "";
    upsertHeadLink("site-favicon", "icon", faviconUrl, favType);
    upsertHeadLink("site-apple-touch-icon", "apple-touch-icon", appleIconUrl, "");

    const targets = document.querySelectorAll("[data-brand-logo], .brand-glyph");
    targets.forEach((el) => {
      if (logoUrl) {
        el.classList.add("brand-glyph--has-img");
        el.innerHTML = "";
        const img = document.createElement("img");
        img.className = "brand-logo-img";
        img.src = logoUrl;
        img.alt = brandName;
        img.onerror = () => {
          el.classList.remove("brand-glyph--has-img");
          el.textContent = "</>";
        };
        el.appendChild(img);
      } else {
        el.classList.remove("brand-glyph--has-img");
        el.textContent = "</>";
      }
    });
  }

  global.BRAND_ASSETS = {
    defaultSvg: DEFAULT_SVG
  };
  global.sanitizeBrandUrl = sanitizeBrandUrl;
  global.applySiteBranding = applySiteBranding;
})(window);
(function () {
  if (typeof document === "undefined") return;
  const run = () => {
    const meta = (window.ACADEMIC_DATA && window.ACADEMIC_DATA.meta) || {};
    if (typeof window.applySiteBranding === "function") {
      window.applySiteBranding(meta);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();