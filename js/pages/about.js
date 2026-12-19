// pages/about.js - the story of the project and the UNEP numbers.

function pageAbout() {
  return `
  <div class="page">
    ${pageHead(l('ليه بركة × تلاجة؟', 'Why Baraka × Fridge?'), l('الأكل مش مجرد رقم', "Food isn't just a number"), l('مشروع عربي يساعد كل بيت يحافظ على نعمته بخطوات بسيطة وعملية.', 'An Arabic project that helps every home protect its food with simple, practical steps.'))}
    <section class="about-story">
      <div><span class="eyebrow">${l('حكايتنا', 'Our story')}</span><h2>${l('لأن البركة بتبدأ من تلاجتك', 'Because the blessing starts in your fridge')}</h2>
        <p>${l('سمّيناه «بركة × تلاجة» لأن كل اختيار صح جوه التلاجة بيضاعف البركة: أكل أقل في الزبالة، فلوس أكتر في جيبك، وموارد محفوظة لكوكبنا.', 'We named it "Baraka × Fridge" because every good choice inside the fridge multiplies the blessing: less food in the bin, more money in your pocket, and resources saved for our planet.')}</p>
        <p>${l('بنرتّب الأكل حسب الأولوية، نقترح وصفات من الموجود، ونقرّبك من جهات تقدر تستفيد من الزيادة.', 'We sort food by priority, suggest recipes from what you have, and point you to charities that can use the surplus.')}</p></div>
      <div class="about-logo">${logoHtml(false)}<div class="multiply">×</div><span>${l('اختيارات صغيرة = أثر كبير', 'Small choices = big impact')}</span></div>
    </section>
    <section class="facts">
      <div class="section-title"><span>${l('حجم المشكلة', 'The size of the problem')}</span><h2>${l('أرقام لازم نقف عندها', 'Numbers worth stopping at')}</h2></div>
      <div class="facts-grid">
        ${card('', `<strong>${n(1.05, 2)}</strong><span>${l('مليار طن', 'billion tonnes')}</span><p>${l('طعام تم هدره عالميًا في ٢٠٢٢', 'of food wasted worldwide in 2022')}</p>`)}
        ${card('', `<strong>${n(19)}${l('٪', '%')}</strong><span>${l('من الطعام', 'of food')}</span><p>${l('المتاح للمستهلكين انتهى كنفايات', 'available to consumers ended up as waste')}</p>`)}
        ${card('', `<strong>${n(79)}</strong><span>${l('كجم للفرد', 'kg per person')}</span><p>${l('متوسط الهدر المنزلي سنويًا', 'average household waste per year')}</p>`)}
      </div>
      <p class="muted">${l('الرقم الكلي (١٫٠٥ مليار طن) بيشمل أجزاء غير قابلة للأكل، وحوالي ٦٠٪ منه هدر منزلي والباقي من المطاعم والتجزئة. رقم ٧٩ كجم هو الجزء المنزلي للفرد.', 'The headline figure (1.05 billion tonnes) includes inedible parts; about 60% is household waste and the rest comes from food service and retail. The 79 kg figure is the household part per person.')}</p>
    </section>
    <section class="about-phases">
      <div class="section-title"><span>${l('إيه اللي جديد وإيه اللي قبله', 'What is new and what came before')}</span><h2>${l('الفرق بين المشروع والهاكاثون', 'The project and the hackathon')}</h2></div>
      <div class="phases-grid">
        ${card('phase-card', `<h3>${l('قبل Arbiter Hacks V1', 'Before Arbiter Hacks V1')}</h3><ul>
          <li>${l('تلاجة بتتبّع الصلاحية وأزرار "استهلكته" و"رميته"', 'A fridge that tracks expiry with "used it" and "threw it" buttons')}</li>
          <li>${l('مكتبة ٢٥٠ وصفة ومطابقة الوصفات بالموجود', 'A 250-recipe library matched to what you have')}</li>
          <li>${l('قايمة جمعيات وبحث OpenStreetMap عن جمعيات قريبة', 'A charity directory and an OpenStreetMap lookup for nearby charities')}</li>
          <li>${l('صفحة تأثيري وتوقع الهدر ومساعد الوصفات', 'The impact page, the waste forecast and the recipe assistant')}</li></ul>`)}
        ${card('phase-card new', `<h3>${l('اتضاف في ١٩ ديسمبر ٢٠٢٦ (الهاكاثون)', 'Added on 19 December 2026 (the hackathon)')}</h3><ul>
          <li>${l('لوحة قياس الهدر: خط الأساس مقابل آخر ٤ أسابيع', 'The waste measurement dashboard: baseline against the last 4 weeks')}</li>
          <li>${l('خطوة "تبرع بدل ما ترمي" وتسجيل كيلو الإنقاذ', 'The donate-instead flow and the rescued kilos it records')}</li>
          <li>${l('تحسينات: لينك ?lang=en، بيانات المشاركة الاجتماعية، وصف أصدق للأرقام', 'Improvements: a ?lang=en link, social sharing metadata, and more honest wording around the numbers')}</li></ul>`)}
      </div>
    </section>
    ${card('source-card', `<span>${icon('globe')}</span><div><h3>${l('المصدر', 'Source')}</h3><p>${l('برنامج الأمم المتحدة للبيئة — تقرير مؤشر هدر الأغذية ٢٠٢٤، بيانات عام ٢٠٢٢.', 'UN Environment Programme, Food Waste Index Report 2024, 2022 data.')}</p></div><a href="https://www.unep.org/resources/publication/food-waste-index-report-2024" target="_blank" rel="noopener noreferrer">${l('اقرأ التقرير', 'Read the report')} ${icon('arrow', 16)}</a>`)}
    <section class="team"><span class="eyebrow">${l('صانع المشروع', 'The builder')}</span><h2>${l('متصمّم بحب لكل بيت عربي', 'Designed with love for every Arab home')}</h2><p>${l('اللي عمل المشروع ده.', 'The person who made this project.')}</p>
      <div class="team-list">
        <article class="team-member"><span class="team-avatar" aria-hidden="true">${l('م', 'M')}</span><b>${l('مينا هاني', 'Mina Hany')}</b><small>${l('صاحب المشروع والمطوّر', 'Project owner and developer')}</small></article>
      </div></section>
  </div>`;
}
