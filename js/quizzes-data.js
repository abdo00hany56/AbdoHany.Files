/**
 * ============================================================================
 * AbdoHany.Files — Open Interactive Quizzes Schema (js/quizzes-data.js)
 * ============================================================================
 * المرحلة الثانية: محرك الاختبارات التفاعلية والشرح الفوري للأخطاء
 *
 * البنية مفتوحة وقابلة للتوسيع:
 * - كل اختبار مرتبط بـ `levelId`, `termId`, `subjectId`, و `topic` (الفصل / الموضوع).
 * - أنواع الأسئلة المدعومة:
 *   - "mcq"  : اختيار من متعدد
 *   - "tf"   : صح أو خطأ
 *   - "code" : تتبع مخرجات كود (مع إبراز الصياغة البرمجية LTR)
 * - حقول السؤال:
 *   - id, type, prompt, code (اختياري), options[], correctIndex, explanation,
 *   - takeaway (اختياري), hints[] / hint (تلميحات اختيارية قبل التسليم)
 * ============================================================================
 */

window.QUIZZES_DATA = {
  quizzes: [
    // =========================================================================
    // C++ Programming: Variables & Loops (Level 2 - Term 1)
    // =========================================================================
    {
      id: "quiz-cpp-vars-loops",
      levelId: "level-2",
      termId: "term-1",
      subjectId: "l2-t1-programming",
      topic: "Variables & Loops (المتغيرات والحلقات)",
      title: "اختبار أساسيات C++: المتغيرات والحلقات التكرارية",
      description:
        "اختبر فهمك لأنواع البيانات، التحويل الضمني، أولويات العمليات، وسلوك حلقات for و while و do-while.",
      difficulty: "متوسط",
      estimatedMinutes: 6,
      questions: [
        {
          id: "q-var-1",
          type: "code",
          prompt: "ما هي قيمة المخرجات التي سيطبعها الكود التالي؟",
          code: `#include <iostream>
using namespace std;

int main() {
    int a = 7, b = 2;
    double res = a / b;
    cout << res << endl;
    return 0;
}`,
          options: ["3.5", "3", "3.0", "خطأ برمجي (Compile Error)"],
          correctIndex: 1,
          explanation:
            "لأن كلا المتغيرين `a` و `b` من نوع `int`، فإن عملية القسمة `a / b` تُنفَّذ كقسمة أعداد صحيحة (Integer Division) فتُنتج `3` قبل أن يتم تخزينها في `res`. للحصول على `3.5` يجب تحويل أحد الطرفين مثل `static_cast<double>(a) / b`.",
          takeaway: "نوع النتيجة في القسمة يتحدد بنوع المعاملات (Operands) قبل الإسناد للمتغير."
        },
        {
          id: "q-var-2",
          type: "tf",
          prompt:
            "في لغة C++، المتغير المُعرّف بـ `const` يمكن تعديل قيمته لاحقاً داخل نفس الدالة إذا لم يكن `static`.",
          options: ["صح", "خطأ"],
          correctIndex: 1,
          explanation:
            "العبارة خاطئة؛ الكلمة المفتاحية `const` تمنع أي تعديل على قيمة المتغير بعد تهيئته (Initialization)، وسيعطي المترجم (Compiler) خطأ عند محاولة إعادة إسناد قيمة جديدة له.",
          takeaway: "استخدم `const` لحماية الثوابت ومنع التعديل غير المقصود."
        },
        {
          id: "q-loop-1",
          type: "code",
          prompt: "كم مرة ستُنفَّذ جملة الطباعة داخل حلقة `do-while` التالية؟",
          code: `int x = 10;
do {
    cout << x << " ";
    x += 5;
} while (x < 10);`,
          options: ["0 مرات (لا تطبع شيئاً)", "مرة واحدة فقط", "مرتين", "حلقة لا نهائية"],
          correctIndex: 1,
          explanation:
            "حلقة `do-while` تنفذ جسم الحلقة أولاً ثم تفحص الشرط في النهاية. هنا تُطبع `10` وتصبح `x = 15`، ثم يُفحص الشرط `15 < 10` (خطأ) فتتوقف الحلقة بعد تنفيذ واحد فقط.",
          takeaway: "تضمن `do-while` تنفيذ الكود مرة واحدة على الأقل حتى لو كان الشرط خاطئاً من البداية."
        },
        {
          id: "q-loop-2",
          type: "mcq",
          prompt: "ما الفرق الأساسي بين `break` و `continue` داخل الحلقات التكرارية؟",
          options: [
            "`break` تنهي التكرار الحالي فقط، و`continue` تنهي الحلقة بالكامل",
            "`break` تخرج من الحلقة فوراً، و`continue` تتخطى بقية التكرار الحالي وتنتقل للتكرار التالي",
            "كلاهما ينهي البرنامج بالكامل مثل `return 0`",
            "`continue` تعمل مع `switch` فقط ولا تعمل مع `for`"
          ],
          correctIndex: 1,
          explanation:
            "عند تنفيذ `break` يتوقف التكرار ويخرج البرنامج من الحلقة نهائياً. أما `continue` فتتجاهل ما تبقى من أوامر في الدورة الحالية وتقفز مباشرة لتحديث العداد وفحص الشرط للدورة التالية.",
          takeaway: "`break` = خروج كامل من الحلقة، `continue` = تخطي الدورة الحالية فقط."
        }
      ]
    },

    // =========================================================================
    // C++ Programming: Pointers & Memory (Level 2 - Term 1)
    // =========================================================================
    {
      id: "quiz-cpp-pointers",
      levelId: "level-2",
      termId: "term-1",
      subjectId: "l2-t1-programming",
      topic: "Pointers & References (المؤشرات والذاكرة)",
      title: "اختبار المؤشرات وإدارة الذاكرة (Pointers & Dynamic Memory)",
      description:
        "أسئلة عملية على معاملات `&` و `*`، المؤشرات والـ Arrays، و`new / delete` لتجنب أخطاء الذاكرة الشائعة.",
      difficulty: "متقدم",
      estimatedMinutes: 7,
      questions: [
        {
          id: "q-ptr-1",
          type: "code",
          prompt: "ما هي المخرجات المتوقعة للكود التالي؟",
          code: `int x = 15;
int* ptr = &x;
*ptr = 40;
cout << x << " " << *ptr;`,
          options: ["15 40", "40 40", "عنوان الذاكرة ثم 40", "خطأ في التعيين"],
          correctIndex: 1,
          explanation:
            "المؤشر `ptr` يحمل عنوان المتغير `x`. عند كتابة `*ptr = 40` فإننا نُعدّل القيمة الموجودة في ذلك العنوان مباشرة (Dereferencing)، وبالتالي تتغير قيمة `x` نفسها إلى `40`، ويطبع الكود `40 40`.",
          takeaway: "`*ptr` تعني الوصول المباشر لقيمة المتغير الذي يشير إليه المؤشر."
        },
        {
          id: "q-ptr-2",
          type: "mcq",
          prompt: "ماذا يحدث إذا نسينا استدعاء `delete` لمتغير تم حجزه باستخدام `new`؟",
          options: [
            "يتم تحرير الذاكرة تلقائياً بمجرد انتهاء الدالة",
            "يحدث تسرب للذاكرة (Memory Leak)",
            "يتضاعف حجم المؤشر في الـ Stack",
            "يتوقف المترجم عن بناء البرنامج (Compile Error)"
          ],
          correctIndex: 1,
          explanation:
            "الذاكرة المحجوزة ديناميكياً عبر `new` تُوضع في الـ Heap ولا تُحرر تلقائياً عند انتهاء النطاق (Scope). نسيان `delete` يترك تلك المساحة محجوزة دون مرجع، مما يسبب تسرباً للذاكرة (Memory Leak).",
          takeaway: "كل `new` يجب أن يقابلها `delete` (وكل `new[]` يقابلها `delete[]`)."
        },
        {
          id: "q-ptr-3",
          type: "tf",
          prompt:
            "المرجع (Reference `int& ref = x;`) يمكن إعادة ربطه ليشير إلى متغير آخر بعد تهيئته، تماماً مثل المؤشر.",
          options: ["صح", "خطأ"],
          correctIndex: 1,
          explanation:
            "العبارة خاطئة؛ المرجع (Reference) هو اسم مستعار (Alias) ثابت للمتغير الذي رُبط به عند الإنشاء ولا يمكن تغييره ليشير إلى متغير آخر لاحقاً، على عكس المؤشر الذي يمكن تغيير العنوان المخزن بداخله.",
          takeaway: "المؤشر مرن ويمكن إعادة توجيهه أو جعله `nullptr`، أما الـ Reference فثابت."
        }
      ]
    },

    // =========================================================================
    // C++ Programming: OOP Concepts (Level 2 - Term 1)
    // =========================================================================
    {
      id: "quiz-cpp-oop",
      levelId: "level-2",
      termId: "term-1",
      subjectId: "l2-t1-programming",
      topic: "OOP (البرمجة الكائنية)",
      title: "اختبار البرمجة الكائنية (Classes, Inheritance & Polymorphism)",
      description:
        "تطبيقات على التغليف، الـ Constructors/Destructors، الوراثة، والدوال الافتراضية (Virtual Functions).",
      difficulty: "متوسط",
      estimatedMinutes: 6,
      questions: [
        {
          id: "q-oop-1",
          type: "mcq",
          prompt: "ما هو محدد الوصول الافتراضي (Default Access Specifier) لأعضاء `class` في لغة C++؟",
          options: ["public", "protected", "private", "static"],
          correctIndex: 2,
          explanation:
            "في لغة C++، تكون أعضاء الـ `class` افتراضياً `private` ما لم يحدد المبرمج غير ذلك، بينما تكون أعضاء الـ `struct` افتراضياً `public`.",
          takeaway: "الفرق الافتراضي الأساسي بين `class` و `struct` في C++ هو `private` مقابل `public`."
        },
        {
          id: "q-oop-2",
          type: "code",
          prompt: "ما هي المخرجات عند تنفيذ الكود التالي؟",
          code: `class Base {
public:
    virtual void show() { cout << "Base"; }
};
class Derived : public Base {
public:
    void show() override { cout << "Derived"; }
};

int main() {
    Base* b = new Derived();
    b->show();
    delete b;
}`,
          options: ["Base", "Derived", "BaseDerived", "خطأ أثناء التشغيل (Runtime Error)"],
          correctIndex: 1,
          explanation:
            "بسبب استخدام الكلمة المفتاحية `virtual` في الدالة `show()` بالكلاس الأب، يتم تفعيل الربط الديناميكي (Dynamic Binding / Polymorphism)، فيستدعي البرنامج نسخة الكلاس الفعلي `Derived` رغم أن نوع المؤشر `Base*`.",
          takeaway: "بدون `virtual`، كان سيتم استدعاء `Base::show()` بناءً على نوع المؤشر."
        },
        {
          id: "q-oop-3",
          type: "tf",
          prompt:
            "عند إنشاء كائن من كلاس مشتق (Derived Class)، يتم استدعاء Constructor الكلاس الأب (Base Class) أولاً قبل Constructor الكلاس المشتق.",
          options: ["صح", "خطأ"],
          correctIndex: 0,
          explanation:
            "العبارة صحيحة! في C++ تبدأ عملية البناء من الأعلى للأسفل (Base أولاً ثم Derived) لضمان تهيئة الأجزاء الموروثة قبل استخدامها، بينما يحدث الهدم (Destructor) بالترتيب العكسي (Derived ثم Base).",
          takeaway: "البناء: Base → Derived | الهدم: Derived → Base."
        }
      ]
    },

    // =========================================================================
    // Data Structures: Complexity & Stacks (Level 2 - Term 1)
    // =========================================================================
    {
      id: "quiz-ds-complexity",
      levelId: "level-2",
      termId: "term-1",
      subjectId: "l2-t1-data-structures",
      topic: "Big-O & Linear Structures",
      title: "اختبار تحليل التعقيد الزمني وهياكل البيانات الخطية",
      description:
        "أسئلة سريعة لقياس فهمك لـ Big-O Notation وعمليات الـ Stack و Linked List.",
      difficulty: "سهل",
      estimatedMinutes: 5,
      questions: [
        {
          id: "q-ds-1",
          type: "mcq",
          prompt: "ما هو التعقيد الزمني (Time Complexity) لعملية الوصول لعنصر في مصفوفة عبر الـ Index مثل `arr[5]`؟",
          options: ["O(n)", "O(log n)", "O(1)", "O(n^2)"],
          correctIndex: 2,
          explanation:
            "المصفوفات مخزنة بشكل متجاور في الذاكرة (Contiguous Memory)، لذلك يُحسب عنوان أي عنصر مباشرة بمعادلة ثابتة `base + index * size` في زمن ثابت `O(1)` بغض النظر عن حجم المصفوفة.",
          takeaway: "الوصول العشوائي في المصفوفة `O(1)` بينما في Linked List هو `O(n)`."
        },
        {
          id: "q-ds-2",
          type: "tf",
          prompt: "هيكل البيانات Stack يعتمد على مبدأ First-In, First-Out (FIFO).",
          options: ["صح", "خطأ"],
          correctIndex: 1,
          explanation:
            "العبارة خاطئة؛ الـ Stack يعتمد على مبدأ LIFO (Last-In, First-Out) أي آخر عنصر يدخل هو أول عنصر يخرج، بينما FIFO هو مبدأ عمل الـ Queue.",
          takeaway: "Stack = LIFO | Queue = FIFO."
        }
      ]
    }
  ]
};
