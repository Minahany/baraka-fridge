import os
HERE=os.path.dirname(os.path.abspath(__file__))
import re,json,glob
keys=set(re.findall(r"^  (\w+): \{ ar:",open(os.path.join(HERE,'../js/data/ingredients.js'),encoding='utf8').read(),re.M))
rows=[];errs=[]
for f in sorted(glob.glob(os.path.join(HERE,'egypt-*.txt')))+sorted(glob.glob(os.path.join(HERE,'world-*.txt'))):
    for ln in open(f,encoding='utf8'):
        ln=ln.strip()
        if not ln: continue
        p=ln.split(';')
        if len(p)==10: p=['EG']+p   # old files: no country column = Egyptian
        if len(p)!=11: errs.append(('fields',len(p),ln[:30]));continue
        country=p.pop(0)
        cat,ar,en,ik,m,s,ia,ie,sa,se=p
        if ar=='كشري مصري':
            sa=sa.replace('للدقة: اخلط الخل مع ماء وثوم وملح وكمون.','للدقّة (صلصة الخل والثوم): اخلط الخل مع ماء وثوم وملح وكمون.')
            se=se.replace('For the dressing, mix','For the dakka (garlic-vinegar dressing), mix')
        ik=ik.split(',')
        for k in ik:
            if k not in keys: errs.append(('key',k,ar))
        ia=ia.split('|');ie=ie.split('|');sa=sa.split('|');se=se.split('|')
        if len(ia)!=len(ie): errs.append(('ing',ar,len(ia),len(ie)))
        if len(sa)!=len(se): errs.append(('steps',ar,len(sa),len(se)))
        if len(sa)<4: errs.append(('fewsteps',ar))
        if len(ia)<3: errs.append(('fewing',ar,len(ia)))
        rows.append(dict(country=country,cat=cat,ar=ar,en=en,keys=ik,mins=int(m),serves=int(s),ingAr=ia,ingEn=ie,stepsAr=sa,stepsEn=se))
seen=set();out=[]
for r in rows:
    if r['ar'] in seen: errs.append(('dup',r['ar']));continue
    seen.add(r['ar']);out.append(r)
print(len(out),errs)
from collections import Counter;print(Counter(r['country'] for r in out))
fb={
'veg':('طاسة خضار مرنة','Flexible vegetable pan',30,3,['500 جم خضار مشكلة (حسب الموجود)','1 بصلة','2 فص ثوم','2 معلقة كبيرة زيت','ملح وفلفل وكمون'],['500 g mixed vegetables (whatever you have)','1 onion','2 garlic cloves','2 tbsp oil','salt, pepper and cumin'],['قطّع الخضار قطعاً متقاربة الحجم.','سخّن الزيت وشوّح البصل والثوم.','ضيف الخضار الأصلب أولاً (جزر وبطاطس) واتركها ٥ دقايق.','ضيف الخضار الطرية (كوسة وفلفل وطماطم) والتوابل.','غطّيها واتركها ١٥ دقيقة على نار هادية.','قدّمها مع العيش أو الأرز.'],['Cut the vegetables into similar pieces.','Heat the oil and sauté the onion and garlic.','Add the firmer vegetables first (carrot, potato) and cook 5 minutes.','Add the softer ones (zucchini, pepper, tomato) and the spices.','Cover and cook 15 minutes on low.','Serve with bread or rice.']),
'grain':('طبق نشويات مرن','Flexible grain dish',30,3,['2 كوب أرز أو مكرونة','1 بصلة','2 حبة طماطم','2 معلقة كبيرة زيت','ملح وفلفل'],['2 cups rice or pasta','1 onion','2 tomatoes','2 tbsp oil','salt and pepper'],['اسلق الأرز أو المكرونة حسب الإرشادات وصفّيها.','شوّح البصل في الزيت.','ضيف الطماطم والتوابل واتركها ١٠ دقايق.','ضيف أي خضار أو بقايا طعام موجودة.','اخلط النشويات بالصلصة وقدّمها ساخنة.'],['Cook the rice or pasta as directed and drain.','Sauté the onion in oil.','Add the tomatoes and seasoning and cook 10 minutes.','Add any vegetables or leftovers you have.','Toss the grains with the sauce and serve hot.']),
'legume':('طبيخ بقوليات مرن','Flexible legume stew',45,4,['2 كوب بقوليات مطبوخة','1 بصلة','2 فص ثوم','2 حبة طماطم','2 معلقة كبيرة زيت','ملح وكمون وليمون'],['2 cups cooked legumes','1 onion','2 garlic cloves','2 tomatoes','2 tbsp oil','salt, cumin and lemon'],['شوّح البصل والثوم في الزيت.','ضيف الطماطم المقطعة واتركها ٨ دقايق.','ضيف البقوليات المطبوخة وكوباً من الماء.','تبّل بالملح والكمون.','اتركها ٢٠ دقيقة على نار هادية.','رشّ الليمون قبل التقديم.'],['Sauté the onion and garlic in oil.','Add the chopped tomatoes and cook 8 minutes.','Add the cooked legumes and a cup of water.','Season with salt and cumin.','Simmer 20 minutes on low.','Squeeze lemon on top before serving.']),
'meat':('لحمة مطبوخة بسيطة','Simple cooked meat',90,4,['500 جم لحمة مقطعة','1 بصلة','2 معلقة كبيرة سمن','ورقة لورا','ملح وفلفل'],['500 g cubed meat','1 onion','2 tbsp ghee','1 bay leaf','salt and pepper'],['حمّر اللحمة في السمن من كل الجهات.','ضيف البصل واللورا وقلّب.','غطّيها بالماء واتركها تغلي.','هدّي النار واتركها ٦٠ دقيقة حتى تطرى.','اضبط الملح وقدّمها مع الأرز.'],['Brown the meat in ghee on all sides.','Add the onion and bay leaf and stir.','Cover with water and bring to a boil.','Lower the heat and cook 60 minutes until tender.','Adjust the salt and serve with rice.']),
'chicken':('فراخ مطبوخة بسيطة','Simple cooked chicken',60,4,['1 فرخة مقطعة','1 بصلة','2 فص ثوم','2 معلقة كبيرة زيت','عصير ليمونة','ملح وفلفل وكمون'],['1 chicken cut up','1 onion','2 garlic cloves','2 tbsp oil','juice of 1 lemon','salt, pepper and cumin'],['تبّل الفراخ بالثوم والليمون والملح والتوابل.','حمّرها في الزيت من الناحيتين.','ضيف البصل وكوب ماء.','غطّيها واتركها ٣٥ دقيقة على نار هادية.','اكشفها ١٠ دقايق لتتحمر وقدّمها.'],['Season the chicken with garlic, lemon, salt and spices.','Brown it in oil on both sides.','Add the onion and a cup of water.','Cover and cook 35 minutes on low.','Uncover 10 minutes to brown and serve.']),
'fish':('سمك بسيط','Simple fish',30,3,['500 جم سمك','2 فص ثوم','عصير ليمونة','2 معلقة كبيرة زيت','ملح وفلفل وكمون'],['500 g fish','2 garlic cloves','juice of 1 lemon','2 tbsp oil','salt, pepper and cumin'],['نظّف السمك واغسله.','تبّله بالثوم والليمون والتوابل.','اتركه ٢٠ دقيقة.','اشويه أو قلّيه أو اخبزه ٤ دقايق من كل ناحية للشرائح.','قدّمه بالليمون وسلطة.'],['Clean and rinse the fish.','Season with garlic, lemon and spices.','Rest 20 minutes.','Grill, fry or bake, about 4 minutes per side for fillets.','Serve with lemon and a salad.']),
'egg':('طبق بيض مرن','Flexible egg dish',15,2,['4 بيضات','1 بصلة أو طماطم أو فلفل','1 معلقة كبيرة زيت','ملح وفلفل'],['4 eggs','1 onion, tomato or pepper','1 tbsp oil','salt and pepper'],['قطّع الخضار الموجودة صغيرة.','شوّحها في الزيت ٣ دقايق.','اخفق البيض مع الملح والفلفل.','اسكبه على الخضار.','قلّب أو غطّي حتى يستوي وقدّمه.'],['Dice whatever vegetables you have.','Sauté in oil for 3 minutes.','Beat the eggs with salt and pepper.','Pour over the vegetables.','Stir or cover until set and serve.']),
'dairy':('طبق ألبان سريع','Quick dairy plate',5,1,['1 كوب زبادي أو جبنة','خضار أو فاكهة حسب الموجود','1 معلقة كبيرة زيت أو عسل','ملح'],['1 cup yogurt or cheese','vegetables or fruit you have','1 tbsp oil or honey','salt'],['ضع الزبادي أو الجبنة في طبق.','قطّع الخضار أو الفاكهة قطعاً صغيرة.','ضيفها فوقه.','رشّ الزيت والملح للطعم المالح أو العسل للحلو.'],['Put the yogurt or cheese in a bowl.','Cut vegetables or fruit into small pieces.','Add them on top.','Drizzle oil and salt for savory, or honey for sweet.']),
'fruit':('سلطة فاكهة مرنة','Flexible fruit salad',10,2,['2 كوب فاكهة مشكلة','1 معلقة كبيرة عسل','عصير نصف ليمونة'],['2 cups mixed fruit','1 tbsp honey','juice of half a lemon'],['اغسل الفاكهة وقشّر ما يلزم.','قطّعها قطعاً صغيرة.','رشّ الليمون.','ضيف العسل وقلّب.','برّدها قبل التقديم.'],['Wash and peel the fruit as needed.','Cut into small pieces.','Sprinkle with lemon.','Add honey and toss.','Chill before serving.']),
'other':('ساندوتش مرن','Flexible sandwich',10,1,['رغيف عيش','حشو حسب الموجود (جبنة، بيض، خضار)','1 معلقة صغيرة زيت','ملح'],['1 loaf of bread','filling you have (cheese, egg, vegetables)','1 tsp oil','salt'],['افتح العيش.','جهّز الحشو (قطّع الخضار أو اسلق البيض).','ضعه في العيش.','حمّصه في طاسة لو حبيت وقدّمه.'],['Open the bread.','Prepare the filling (cut vegetables or boil eggs).','Put it in the bread.','Toast it in a pan if you like and serve.']),
}
fbo={k:dict(ar=v[0],en=v[1],mins=v[2],serves=v[3],ingAr=v[4],ingEn=v[5],stepsAr=v[6],stepsEn=v[7]) for k,v in fb.items()}
ts="// recipes.js - the built-in recipe library (generated by recipe-data/build_recipes.py, do not edit by hand).\n"
ts+="// Each recipe: cat = category, ar/en = names, keys = main ingredient keys (see ingredients.js),\n"
ts+="// mins = minutes, serves = people, ingAr/ingEn = ingredients with amounts, stepsAr/stepsEn = method.\n"
ts+="const recipes = "+json.dumps(out,ensure_ascii=False,indent=0)+"\n"
ts+="\n// Flexible recipes used when no library recipe matches. One per ingredient type.\n"
ts+="const fallbacks = "+json.dumps(fbo,ensure_ascii=False,indent=0)
open(os.path.join(HERE,'../js/data/recipes.js'),'w',encoding='utf8').write(ts)
