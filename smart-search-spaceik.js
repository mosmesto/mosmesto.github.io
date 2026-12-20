/* Local, explainable catalogue matching. No user messages leave the browser. */
(function (root) {
  'use strict';
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[–—]/g, '-').replace(/\u00a0/g, ' ');
  const types = [ ['podcast', /подкаст|стрим|запис.{0,12}(видео|аудио|голос|интервью)|микрофон/], ['hall', /переговор|конференц|совещан|делов.{0,8}встреч|собеседован|презентац|семинар|тренинг|мастер.класс|собран|переговорить|презентовать|обучени|встреч[ауи] (?:на|для)|место для встреч/], ['warehouse', /склад|хранен|хранить|хранения|товар.{0,10}хран|логист/], ['catering', /кафе|ресторан|кофейн|столов|общепит/], ['shop', /магазин|торгов|бутик|ритейл|пункт выдачи/], ['production', /производ|цех|мастерск/], ['coworking', /коворк|за комп(?:ом|ьютером)|рабоч.{0,8}мест|поработать|за ноутбук|тихо поработать/], ['office', /офис|команд.{0,10}работ|работ.{0,10}команд|кабинет/]];
  const purposes = {hall:'для деловых переговоров и корпоративных мероприятий', office:'для работы команды', coworking:'для индивидуальной работы', podcast:'для записи аудио и видео', warehouse:'для хранения товаров', catering:'для бизнеса в сфере питания', shop:'для розничной торговли', production:'для производства'};
  const words = {'один':1,'одного':1,'двух':2,'два':2,'двое':2,'пару':2,'пара':2,'двоих':2,'три':3,'троих':3,'четыре':4,'четверых':4,'пять':5,'пятерых':5,'шесть':6,'шестерых':6,'семь':7,'восемь':8,'девять':9,'десять':10,'полтора':1.5};
  const stationKey = text => norm(text).replace(/[^а-я0-9]+/g, ' ').trim();
  const stationAliases = new Map([
    ['анинно', 'Аннино'],
    ['анино', 'Аннино'],
    ['выставочная', 'Деловой центр'],
    ['международная', 'Москва-Сити'],
    ['рудн', 'Университет дружбы народов']
  ]);
  const canonicalStation = name => stationAliases.get(stationKey(name)) || name;
  const sameStation = (a, b) => stationKey(canonicalStation(a)) === stationKey(canonicalStation(b));
  const stationNames = new Map((root.MosMetroStationNames || [])
    .map(name => [stationKey(name), name]));
  stationAliases.forEach((name, alias) => { stationNames.set(alias, name); });

  const stationEndings = {
    'ая': ['ой', 'ую'],
    'яя': ['ей', 'юю'],
    'ое': ['ого', 'ому', 'ом'],
    'ее': ['его', 'ему', 'ем'],
    'ие': ['их', 'им', 'ими'],
    'ые': ['ых', 'ым', 'ыми'],
    'ый': ['ого', 'ому', 'ом'],
    'ий': ['его', 'ему', 'ем'],
    'ы': ['ов', 'ам', 'ами', 'ах'],
    'и': ['ов', 'ей', 'ах', 'ами', 'ям']
  };
  function stationWordMatches(name, word) {
    if (name === word) return true;
    const ending = name.length >= 5 && Object.keys(stationEndings).find(key => name.endsWith(key));
    if (!ending) return false;
    const stem = name.slice(0, -ending.length);
    return stationEndings[ending].some(value => word === stem + value);
  }

  function stationFilter(text, listings) {
    const words = stationKey(text);
    const explicit = text.match(/(?:^|[^а-я])(?:(?:метро|станци[яию])(?![а-я])|м\.)\s*[«"„“]?([^?!.;,»"]+)/);
    const tailStop = /^(?:есть|ищу|найди|подбери|покажи|нужен|нужна|нужно|до|от|за|на|для|в|с|и|бюджет|район|округ|недорого|рядом|сегодня|завтра)$/;
    const candidate = [];
    if (explicit) {
      for (const word of stationKey(explicit[1]).split(' ')) {
        if (!word || tailStop.test(word) || (!candidate.length && /^\d+$/.test(word)) || candidate.length === 4) break;
        candidate.push(word);
      }
    }
    const names = new Map(stationNames);
    listings.forEach(function (listing) {
      if (listing.metro) names.set(stationKey(listing.metro), canonicalStation(listing.metro));
    });
    const beginsAt = (query, key) => query === key || query.startsWith(key + ' ');
    const ordered = [...names.entries()].sort((a, b) => b[0].length - a[0].length);
    const matchesPhrase = (key, phrase) => {
      const keyWords = key.split(' ');
      return keyWords.length <= phrase.length &&
        keyWords.every((part, i) => stationWordMatches(part, phrase[i]));
    };
    if (candidate.length) {
      const phrase = candidate.join(' ');
      const exact = ordered.find(([key]) => beginsAt(phrase, key));
      if (exact) return {metro: exact[1], metroUnresolved: null};
      const inflected = ordered.filter(([key]) => matchesPhrase(key, candidate));
      if (inflected.length && new Set(inflected.map(([, name]) => name)).size === 1)
        return {metro: inflected[0][1], metroUnresolved: null};
      return {metro: null, metroUnresolved: phrase};
    }
    const exact = ordered.find(([key]) => (' ' + words + ' ').includes(' ' + key + ' '));
    if (exact) return {metro: exact[1], metroUnresolved: null};
    const near = words.match(/(?:^| )(?:у|возле|около|рядом с|на) (.+)/);
    if (near) {
      const phrase = near[1].split(' ');
      const inflected = ordered.filter(([key]) => matchesPhrase(key, phrase));
      if (inflected.length && new Set(inflected.map(([, name]) => name)).size === 1)
        return {metro: inflected[0][1], metroUnresolved: null};
    }
    return {metro: null, metroUnresolved: null};
  }
  function parse(q, listings) {
    let t=norm(q).replace(/(^|[^а-я])([а-я]+)(?=\s+(?:челов|сотруд|гост|участ|час|месяц|дн|руб|тыс|мест))/g,(m,p,w)=>p+(words[w]||w));
    const groupSizes = {двоих:2, троих:3, четверых:4, пятерых:5, шестерых:6, семерых:7, восьмерых:8, девятерых:9, десятерых:10};
    t=t.replace(/((?:на|для)\s+)(двоих|троих|четверых|пятерых|шестерых|семерых|восьмерых|девятерых|десятерых)(?![а-я])/g,
      (_, prefix, group)=>prefix+groupSizes[group]+' человек');
    const type=types.find(x=>x[1].test(t))?.[0]
      || (/обсудить (?:проект|работу)|встретиться с (?:клиент|команд)|собрать команд/.test(t) ? 'hall' : null);
    const people=t.match(/(\d+)\s*(?:человек|чел\.?|сотрудник|гост|участник|мест(?![а-я]))/)?.[1];
    const areaUnit='(?:м²|м2|кв\\.?\\s*м\\.?|квадрат(?:ных\\s+метр(?:ов|а)?|ов|а)?)';
    const range=t.match(new RegExp('(?:от\\s*)?(\\d+)\\s*(?:'+areaUnit+'\\s*)?(?:до|-)\\s*(\\d+)\\s*'+areaUnit));
    const area=t.match(new RegExp('(?:(от|до|не менее|не более)\\s*)?(\\d+)\\s*'+areaUnit));
    const duration=t.match(/(?:на\s*)?(\d+(?:[.,]\d+)?)\s*(час(?:а|ов)?|ч\.?|месяц(?:а|ев)?|мес\.?|дн(?:я|ей|\.)?|день|сут(?:ки|ок)?)(?![а-я0-9])/);
    const hourly=/почас|за час|в час|\/\s*ч(?:ас)?|на час|на полдня/.test(t)||!!(duration&&/^ч/.test(duration[2]));
    const monthly=/помесяч|в месяц|\/мес|на месяц/.test(t)||!!(duration&&/мес/.test(duration[2]));
    const budgetText=range?t.replace(range[0],' '):area?t.replace(area[0],' '):t;
    const b=budgetText.match(/(\d+(?:[ .]\d{3})*(?:[.,]\d+)?)\s*(тысяч[аи]?|тыс\.?|к(?=\s|$)|млн|₽|руб)/)||budgetText.match(/(?:бюджет\s*(?:до|:|=)?\s*|не (?:дороже|больше)\s*|максимум\s*|уложиться в\s*|до\s*)(\d+(?:[ .]\d{3})*(?:[.,]\d+)?)(?!\d)/);
    const budget=b&&(!b[2]&&(Number(b[1])<100||/^\s*(?:м²|м2|кв|квадрат|чел|час|месяц|дн|мест)/.test(budgetText.slice(b.index+b[0].length)))?null:Number(b[1].replace(/\s/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.'))*(/тыс|^к$/.test(b[2]||'')?1000:/млн/.test(b[2]||'')?1000000:1));
    const {metro, metroUnresolved} = stationFilter(t, listings);
    const district=['СВАО','ЮВАО','ЮЗАО','СЗАО','ЦАО','САО','ВАО','ЮАО','ЗАО'].find(d=>new RegExp('(^|[^а-я])'+norm(d)+'([^а-я]|$)').test(t))||(/в центре|центр города/.test(t)?'ЦАО':null);
    return {type,people:people?+people:null,areaMin:range?+range[1]:area&&!/до|не более/.test(area[1]||'')?+area[2]:null,areaMax:range?+range[2]:area&&/до|не более/.test(area[1]||'')?+area[2]:null,budget:budget||null,metro,metroUnresolved,district,hourly,monthly,duration:duration?+duration[1].replace(',','.'):null,perUnit:/за час|в час|\/\s*ч(?:ас)?|в месяц|за месяц|\/мес/.test(t),heat:/тепл[оыая]|с отоплен/.test(t),vent:/с вентиляц/.test(t),cheap:/дешев|недорог|бюджетн|подешевле/.test(t),date:/завтра|сегодня|понедельник|вторник|среду|четверг|пятниц|суббот|воскресень|\d{1,2}[./]\d{1,2}|\d{1,2}\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/.test(t),unsupported:/день рождения|свадьб|вечеринк|встрет.{0,12}друг|встреч.{0,12}друг/.test(t),shortDay:duration&&/дн|день|сут/.test(duration[2])};
  }
  function create(listings, money) {
    let previous=null;
    function rank(p) {
      const mode=p.hourly?'час':p.monthly?'мес':null;
      const ranked=[];
      for(const l of listings) {
        if(p.type&&l.type!==p.type||p.people&&(!l.people||l.people<p.people)||p.areaMin&&l.area<p.areaMin||p.areaMax&&l.area>p.areaMax||p.metro&&!sameStation(l.metro,p.metro)||p.district&&l.district!==p.district||p.heat&&!l.heat||p.vent&&!l.vent)continue;
        let unit=mode||l.unit, rate=unit===l.unit?l.price:unit==='час'?l.hourPrice:null;
        if(!rate)continue;
        let cost=rate*(p.duration&&!p.perUnit? p.duration:1);
        if(p.budget&&cost>p.budget)continue;
        const reasons=[];let score=0;
        if(p.type){reasons.push(purposes[l.type]);score+=40;}if(p.people){reasons.push('вмещает '+l.people+' чел.');score+=20-Math.min(10,l.people-p.people);}
        if(p.budget){reasons.push('в пределах бюджета');score+=20;}if(p.metro){reasons.push('м. '+l.metro);score+=15;}if(p.district){reasons.push(l.district);score+=10;}
        if(p.areaMin||p.areaMax){reasons.push(l.area+' м²');score+=10;}if(p.heat)reasons.push('есть отопление');if(p.vent)reasons.push('есть вентиляция');
        if(!reasons.length)reasons.push(purposes[l.type]||'из каталога');
        ranked.push({listing:l,score,cost,rate,unit,reasons,priceText:money(cost)+(p.duration&&!p.perUnit?' за '+p.duration+' '+(unit==='час'?'ч.':'мес.'):' / '+unit)});
      }
      ranked.sort((a,b)=>b.score-a.score||(a.unit===b.unit?a.cost-b.cost:0));
      if(p.cheap)ranked.sort((a,b)=>a.unit===b.unit?a.cost-b.cost:b.score-a.score);
      return ranked;
    }
    function hasFilters(p) {
      return Boolean(p.type || p.people || p.areaMin || p.areaMax || p.budget ||
        p.metro || p.district || p.hourly || p.monthly || p.cheap || p.heat || p.vent);
    }
    function suggestion(p, count) {
      const choices = [
        ['metro', 'Искать у других станций', 'Попробую без привязки к станции'],
        ['district', 'Искать в других районах', 'Попробую без ограничения по району'],
        ['budget', 'Показать варианты дороже', 'Попробую без ограничения по бюджету'],
        ['areaMin', 'Включить помещения поменьше', 'Попробую без минимальной площади'],
        ['areaMax', 'Включить помещения побольше', 'Попробую без максимальной площади']
      ];
      for (const [criterion, label, query] of choices) {
        if (!p[criterion]) continue;
        const criteria = {...p, [criterion]: null};
        if ((hasFilters(criteria) || criterion === "metro") && rank(criteria).length > count) return {label, query, criteria};
      }
      return null;
    }
    function answer(q, options={}) {
      let p=options.criteria ? {...options.criteria} : parse(q,listings), follow=/^(а\s|и\s|тогда\s|лучше\s|только\s|можно\s+подешевле|а если|желательно\s|поближе\s|до\s|у метро\s|бюджет\s|не дороже\s|на\s+\d)/.test(norm(q));
      if (!options.criteria && previous && (follow || previous.metroUnresolved && p.metro && !p.type)) {
        const fresh = p;
        p = {...previous};
        for (const key of Object.keys(fresh)) {
          if (fresh[key]) p[key] = fresh[key];
        }
        if (fresh.metro || fresh.metroUnresolved) {
          p.metro = fresh.metro;
          p.metroUnresolved = fresh.metroUnresolved;
        }
        if (fresh.hourly || fresh.monthly) {
          p.hourly = fresh.hourly;
          p.monthly = fresh.monthly;
          p.perUnit = fresh.perUnit;
          p.duration = fresh.duration || null;
          p.shortDay = fresh.shortDay;
        }
      }
      const result=(text,items=[],matches=[])=>({text,items,matches,general:false});
      if(p.unsupported)return result('В демонстрационном каталоге нет помещений для частных праздников и дружеских встреч. Доступны помещения для работы, деловых переговоров, обучения и бизнеса.');
      if(p.shortDay)return result('Уточните, сколько часов или месяцев вам понадобится. В каталоге указаны почасовые и помесячные тарифы.');
      if (p.metroUnresolved) {
        previous = p;
        return result('Не удалось распознать станцию «' + p.metroUnresolved + '». Уточните её название, и я проверю каталог.');
      }
      if(!hasFilters(p) && !options.criteria)return {general:true,text:'Расскажите о задаче: что планируете делать, сколько участников, на какой срок, какой бюджет или район?',items:[],matches:[]};
      previous=p;
      if(p.budget&&!p.hourly&&!p.monthly&&!p.type)return result('Уточните срок аренды: несколько часов или месяц? Это важно для сравнения стоимости.');
      const ranked=rank(p);
      const matches=ranked.slice(0,6);
      const count = ranked.length;
      const searchState = count > 2 ? 'matched' : 'limited';
      const next = searchState === 'limited' ? suggestion(p, count) : null;
      const stationListings = p.metro ? listings.filter(item => sameStation(item.metro, p.metro)) : [];
      let text;
      if (count) {
        text = 'Найдено: '+count+'. '+(p.date?'Доступность на дату нужно подтвердить: общей базы занятости нет. ':'')+
          'Стоимость указана по каталогу, без дополнительных комиссий.';
      } else if (!p.metro) {
        text = 'Точных совпадений по заданным условиям нет.';
      } else if (!stationListings.length) {
        text = 'В каталоге пока нет помещений у метро «' + p.metro + '».';
      } else if (p.type && !stationListings.some(item => item.type === p.type)) {
        text = 'У метро «' + p.metro + '» есть помещения, но запрошенного типа в каталоге нет.';
      } else {
        text = 'У метро «' + p.metro + '» есть помещения, но по вашим условиям подходящих вариантов нет.';
      }
      return {...result(text, matches.map(x=>x.listing), matches), searchState, suggestion:next};
    }
    return {answer,reset:()=>{previous=null}};
  }
  root.MosSmartSearch={create,parse,sameStation};
})(typeof window==='undefined'?globalThis:window);
