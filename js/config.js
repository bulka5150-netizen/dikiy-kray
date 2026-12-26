/* Дикий Край — конфигурация: блоки, предметы, рецепты. */
(function () {
  'use strict';
  const DK = window.DK = window.DK || {};

  // ---- Идентификаторы блоков ----
  const B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAVES: 5,
    SAND: 6, SANDSTONE: 7, SNOW: 8, ICE: 9,
    COAL_ORE: 10, COPPER_ORE: 11, IRON_ORE: 12, GOLD_ORE: 13, CRYSTAL_ORE: 14,
    WATER: 15, LAVA: 16,
    TORCH: 17, WORKBENCH: 18, PLANKS: 19, STONE_BRICKS: 20, PLATFORM: 21,
    CACTUS: 22, PINE_LEAVES: 23, FLOWER: 24, TALL_GRASS: 25, MUSHROOM: 26,
    SAPLING: 27, BEDROCK: 28, CAMPFIRE: 29, GLASS: 30
  };
  DK.B = B;

  function def(id, key, name, o) {
    return Object.assign({
      id, key, name, solid: true, opaque: true, hardness: 1, tier: 0, tool: 'pick',
      light: 0, liquid: false, replaceable: false, drops: [], colors: ['#888'],
      oneWay: false, support: null, group: 'ground'
    }, o);
  }

  // ---- Блоки (индекс = id) ----
  const blocks = [];
  blocks[B.AIR] = def(B.AIR, 'air', 'Воздух', { solid: false, opaque: false, hardness: 0, group: 'air' });
  blocks[B.GRASS] = def(B.GRASS, 'grass', 'Трава', {
    hardness: 0.4, drops: [{ item: 'dirt', min: 1, max: 1 }],
    colors: ['#5d9b3a', '#71b24a', '#7a5133', '#8b5e3c']
  });
  blocks[B.DIRT] = def(B.DIRT, 'dirt', 'Земля', {
    hardness: 0.35, drops: [{ item: 'dirt', min: 1, max: 1 }],
    colors: ['#7a5133', '#8b5e3c', '#6a452b']
  });
  blocks[B.STONE] = def(B.STONE, 'stone', 'Камень', {
    hardness: 1.05, drops: [{ item: 'stone', min: 1, max: 1 }],
    colors: ['#7d828a', '#8d929a', '#666b73']
  });
  blocks[B.WOOD] = def(B.WOOD, 'wood', 'Дерево', {
    tool: 'axe', group: 'wood', hardness: 0.55,
    drops: [{ item: 'wood', min: 1, max: 1, chance: 0.82 }, { item: 'wood', min: 1, max: 1, chance: 0.28 }],
    colors: ['#7b5230', '#93653d', '#5f3e23']
  });
  blocks[B.LEAVES] = def(B.LEAVES, 'leaves', 'Листва', {
    tool: 'axe', solid: false, opaque: false, opacity: 2, hardness: 0.16, group: 'wood',
    drops: [{ item: 'sapling', min: 1, max: 1, chance: 0.12 }],
    colors: ['#3f7f36', '#579b46', '#2e6329']
  });
  blocks[B.SAND] = def(B.SAND, 'sand', 'Песок', {
    hardness: 0.3, drops: [{ item: 'sand', min: 1, max: 1 }],
    colors: ['#dcc486', '#e8d294', '#c8ae6e']
  });
  blocks[B.SANDSTONE] = def(B.SANDSTONE, 'sandstone', 'Песчаник', {
    hardness: 0.65, drops: [{ item: 'sandstone', min: 1, max: 1 }],
    colors: ['#c2a36b', '#d1b47c', '#a88b57']
  });
  blocks[B.SNOW] = def(B.SNOW, 'snow', 'Снег', {
    hardness: 0.3, drops: [{ item: 'snow', min: 1, max: 1 }],
    colors: ['#eef5fb', '#d8e7f3', '#c2d8ea']
  });
  blocks[B.ICE] = def(B.ICE, 'ice', 'Лёд', {
    hardness: 0.6, opaque: false, opacity: 2, drops: [{ item: 'ice', min: 1, max: 1 }],
    colors: ['#9fd4ee', '#c4e8f8', '#7fbfe0']
  });
  blocks[B.COAL_ORE] = def(B.COAL_ORE, 'coal_ore', 'Угольная руда', {
    hardness: 1.3, drops: [{ item: 'coal', min: 1, max: 2 }],
    colors: ['#7d828a', '#26272c', '#141518']
  });
  blocks[B.COPPER_ORE] = def(B.COPPER_ORE, 'copper_ore', 'Медная руда', {
    hardness: 1.4, drops: [{ item: 'copper_ore', min: 1, max: 2 }],
    colors: ['#7d828a', '#c9773d', '#e69a5c']
  });
  blocks[B.IRON_ORE] = def(B.IRON_ORE, 'iron_ore', 'Железная руда', {
    hardness: 1.7, drops: [{ item: 'iron_ore', min: 1, max: 1 }],
    colors: ['#7d828a', '#c9a58d', '#9c6b52']
  });
  blocks[B.GOLD_ORE] = def(B.GOLD_ORE, 'gold_ore', 'Золотая руда', {
    hardness: 2.05, tier: 2, drops: [{ item: 'gold_ore', min: 1, max: 1 }],
    colors: ['#7d828a', '#f2c33c', '#ffe27a']
  });
  blocks[B.CRYSTAL_ORE] = def(B.CRYSTAL_ORE, 'crystal_ore', 'Кристальная руда', {
    hardness: 2.4, tier: 3, light: 4, drops: [{ item: 'crystal', min: 1, max: 1 }],
    colors: ['#5d6170', '#b07cf2', '#e3c4ff', '#7de3ff']
  });
  blocks[B.WATER] = def(B.WATER, 'water', 'Вода', {
    solid: false, opaque: false, liquid: true, replaceable: true, hardness: 0, opacity: 2, group: 'liquid',
    colors: ['#3f8fd6', '#7cc0f2', '#2b6dba']
  });
  blocks[B.LAVA] = def(B.LAVA, 'lava', 'Лава', {
    solid: false, opaque: false, liquid: true, replaceable: true, hardness: 0, light: 11, opacity: 5, group: 'liquid',
    colors: ['#f26a1b', '#ffb238', '#b8320e']
  });
  blocks[B.TORCH] = def(B.TORCH, 'torch', 'Факел', {
    solid: false, opaque: false, hardness: 0.05, light: 14, tool: 'any', group: 'furniture',
    drops: [{ item: 'torch', min: 1, max: 1 }], colors: ['#ffcf5a', '#ff8a2a', '#7b5230']
  });
  blocks[B.WORKBENCH] = def(B.WORKBENCH, 'workbench', 'Верстак', {
    tool: 'axe', hardness: 0.5, group: 'furniture',
    drops: [{ item: 'workbench', min: 1, max: 1 }], colors: ['#b07a45', '#7d512b', '#d3a064']
  });
  blocks[B.PLANKS] = def(B.PLANKS, 'planks', 'Доски', {
    tool: 'axe', hardness: 0.5, group: 'wood', drops: [{ item: 'planks', min: 1, max: 1 }],
    colors: ['#b98552', '#a87443', '#8d5e34']
  });
  blocks[B.STONE_BRICKS] = def(B.STONE_BRICKS, 'stone_bricks', 'Каменные кирпичи', {
    hardness: 0.9, drops: [{ item: 'stone_bricks', min: 1, max: 1 }],
    colors: ['#8a8f97', '#6f747c', '#a3a8b0']
  });
  blocks[B.PLATFORM] = def(B.PLATFORM, 'platform', 'Платформа', {
    solid: false, oneWay: true, opaque: false, tool: 'axe', hardness: 0.3, group: 'wood',
    drops: [{ item: 'platform', min: 1, max: 1 }], colors: ['#b98552', '#8d5e34']
  });
  blocks[B.CACTUS] = def(B.CACTUS, 'cactus', 'Кактус', {
    tool: 'axe', solid: false, opaque: false, hardness: 0.35, group: 'wood',
    drops: [{ item: 'cactus', min: 1, max: 1 }], colors: ['#3f8f4c', '#58ab61', '#2e6f3a']
  });
  blocks[B.PINE_LEAVES] = def(B.PINE_LEAVES, 'pine_leaves', 'Хвоя', {
    tool: 'axe', solid: false, opaque: false, opacity: 2, hardness: 0.16, group: 'wood',
    drops: [{ item: 'sapling', min: 1, max: 1, chance: 0.1 }],
    colors: ['#2f6654', '#3f7f69', '#dcecf3']
  });
  blocks[B.FLOWER] = def(B.FLOWER, 'flower', 'Цветок', {
    solid: false, opaque: false, tool: 'any', hardness: 0.02, replaceable: true, group: 'plant',
    colors: ['#ff6f7d', '#ffd35a', '#6fbf4a']
  });
  blocks[B.TALL_GRASS] = def(B.TALL_GRASS, 'tall_grass', 'Высокая трава', {
    solid: false, opaque: false, tool: 'any', hardness: 0.02, replaceable: true, group: 'plant',
    colors: ['#6fae4a', '#8cc75e']
  });
  blocks[B.MUSHROOM] = def(B.MUSHROOM, 'mushroom', 'Гриб', {
    solid: false, opaque: false, tool: 'any', hardness: 0.05, replaceable: true, group: 'plant',
    light: 2, drops: [{ item: 'mushroom', min: 1, max: 1 }],
    colors: ['#e6d8c4', '#d96a5a', '#f4ead8']
  });
  blocks[B.SAPLING] = def(B.SAPLING, 'sapling', 'Саженец', {
    solid: false, opaque: false, tool: 'any', hardness: 0.08, group: 'plant', support: 'soil',
    drops: [{ item: 'sapling', min: 1, max: 1 }], colors: ['#6fae4a', '#7b5230']
  });
  blocks[B.BEDROCK] = def(B.BEDROCK, 'bedrock', 'Адский камень', {
    hardness: -1, group: 'ground', colors: ['#2b2d36', '#40434f', '#1c1e25']
  });
  blocks[B.CAMPFIRE] = def(B.CAMPFIRE, 'campfire', 'Костёр', {
    solid: false, opaque: false, tool: 'axe', hardness: 0.45, light: 13, group: 'furniture', support: 'solid',
    drops: [{ item: 'campfire', min: 1, max: 1 }], colors: ['#ffb238', '#ff6a1b', '#6b4a2f']
  });
  blocks[B.GLASS] = def(B.GLASS, 'glass', 'Стекло', {
    opaque: false, hardness: 0.4, drops: [{ item: 'glass', min: 1, max: 1 }],
    colors: ['#bfe6f5', '#e8f8ff', '#8cc7de']
  });

  // Дополнительные поля, которых нет в базовом def
  blocks[B.WORKBENCH].support = 'solid';
  blocks[B.TORCH].support = 'solid';
  blocks[B.PLATFORM].support = 'solid';

  // ---- Предметы ----
  const items = {};
  function item(key, name, o) {
    items[key] = Object.assign({ key, name, type: 'material', stack: 999, desc: '', place: null }, o);
  }

  // Блоки-предметы
  item('dirt', 'Земля', { type: 'block', place: B.DIRT, desc: 'Мягкая почва. На ней растут деревья.' });
  item('stone', 'Камень', { type: 'block', place: B.STONE, desc: 'Прочный строительный материал.' });
  item('sand', 'Песок', { type: 'block', place: B.SAND, desc: 'Из песка на верстаке варят стекло.' });
  item('sandstone', 'Песчаник', { type: 'block', place: B.SANDSTONE, desc: 'Спрессованный песок.' });
  item('snow', 'Снег', { type: 'block', place: B.SNOW, desc: 'Холодный и мягкий.' });
  item('ice', 'Лёд', { type: 'block', place: B.ICE, desc: 'Слегка пропускает свет.' });
  item('planks', 'Доски', { type: 'block', place: B.PLANKS, desc: 'Отличный материал для дома.' });
  item('stone_bricks', 'Каменные кирпичи', { type: 'block', place: B.STONE_BRICKS, desc: 'Красивая кладка для крепости.' });
  item('glass', 'Стекло', { type: 'block', place: B.GLASS, desc: 'Прозрачный блок для окон.' });
  item('cactus', 'Кактус', { type: 'block', place: B.CACTUS, desc: 'Колючий, но строить из него можно.' });
  item('platform', 'Платформа', { type: 'block', place: B.PLATFORM, desc: 'Сквозь неё можно спрыгнуть вниз (S).' });
  item('torch', 'Факел', { type: 'block', place: B.TORCH, desc: 'Освещает пещеры. Ставится у стены.' });
  item('workbench', 'Верстак', { type: 'block', place: B.WORKBENCH, desc: 'Рядом с ним открываются новые рецепты.' });
  item('campfire', 'Костёр', { type: 'block', place: B.CAMPFIRE, desc: 'Греет, светит и постепенно лечит рядом.' });
  item('sapling', 'Саженец', { type: 'block', place: B.SAPLING, desc: 'Посадите на землю или траву. Вырастет в дерево.' });
  item('mushroom', 'Гриб', { type: 'block', place: B.MUSHROOM, desc: 'Растёт в пещерах. Нужен для лечебного отвара.' });
  item('wood', 'Дерево', { type: 'material', desc: 'Строительный и ремесленный материал. Из него делают доски, факелы и верстак.' });
  item('coal', 'Уголь', { type: 'material', desc: 'Горит жарко. Из угля и дерева выйдет больше факелов.' });
  item('copper_ore', 'Медная руда', { type: 'material', desc: 'Мягкий металл. Пригодится для инструментов.' });
  item('iron_ore', 'Железная руда', { type: 'material', desc: 'Из железа делают кирку, топор и меч получше.' });
  item('gold_ore', 'Золотая руда', { type: 'material', desc: 'Благородный металл для снаряжения.' });
  item('crystal', 'Кристалл', { type: 'material', desc: 'Сияющий кристалл из самых глубоких пещер.' });
  item('gel', 'Гель', { type: 'material', desc: 'Липкая слизь. Из неё делают факелы и отвары.' });

  // Инструменты и оружие
  item('copper_pickaxe', 'Медная кирка', {
    type: 'tool', stack: 1, kind: 'pick', tier: 1, power: 1.0, damage: 4, cooldown: 0.32,
    desc: 'Добывает камень, землю и руду. Золото и кристаллы ей не по зубам.'
  });
  item('iron_pickaxe', 'Железная кирка', {
    type: 'tool', stack: 1, kind: 'pick', tier: 2, power: 1.55, damage: 6, cooldown: 0.28,
    desc: 'Быстрее меди и берёт золотую руду. Кристаллам нужна золотая кирка.'
  });
  item('gold_pickaxe', 'Золотая кирка', {
    type: 'tool', stack: 1, kind: 'pick', tier: 3, power: 2.15, damage: 8, cooldown: 0.24,
    desc: 'Самая быстрая кирка. Добывает даже кристаллы.'
  });
  item('copper_axe', 'Медный топор', {
    type: 'tool', stack: 1, kind: 'axe', tier: 1, power: 1.0, damage: 5, cooldown: 0.35,
    desc: 'Рубит деревья, доски, платформы и кактусы.'
  });
  item('iron_axe', 'Железный топор', {
    type: 'tool', stack: 1, kind: 'axe', tier: 2, power: 1.65, damage: 7, cooldown: 0.3,
    desc: 'Валит деревья заметно быстрее медного.'
  });
  item('copper_sword', 'Медный меч', {
    type: 'tool', stack: 1, kind: 'sword', tier: 1, damage: 11, cooldown: 0.42, reach: 1.95, knockback: 190,
    desc: 'Первое оружие исследователя. Бьёт в сторону курсора.'
  });
  item('iron_sword', 'Железный меч', {
    type: 'tool', stack: 1, kind: 'sword', tier: 2, damage: 18, cooldown: 0.4, reach: 2.05, knockback: 240,
    desc: 'Надёжный клинок против зомби и летучих мышей.'
  });
  item('gold_sword', 'Золотой меч', {
    type: 'tool', stack: 1, kind: 'sword', tier: 2, damage: 26, cooldown: 0.37, reach: 2.15, knockback: 290,
    desc: 'Сверкает и отлично рубит ночных гостей.'
  });
  item('crystal_sword', 'Кристальный клинок', {
    type: 'tool', stack: 1, kind: 'sword', tier: 3, damage: 38, cooldown: 0.35, reach: 2.35, knockback: 360, glow: 5,
    desc: 'Легендарное оружие глубин. Светится в темноте.'
  });
  item('heal_potion', 'Лечебный отвар', {
    type: 'potion', stack: 30, heal: 45, cooldown: 1.0,
    desc: 'Восстанавливает 45 здоровья. Нажмите ЛКМ с отваром в руке или H.'
  });

  // ---- Рецепты ----
  const recipes = [
    { id: 'torch_gel', out: { item: 'torch', count: 3 }, need: [{ item: 'wood', count: 1 }, { item: 'gel', count: 1 }] },
    { id: 'torch_coal', out: { item: 'torch', count: 4 }, need: [{ item: 'wood', count: 1 }, { item: 'coal', count: 1 }] },
    { id: 'workbench', out: { item: 'workbench', count: 1 }, need: [{ item: 'wood', count: 8 }] },
    { id: 'planks', out: { item: 'planks', count: 2 }, need: [{ item: 'wood', count: 1 }] },
    { id: 'platform', out: { item: 'platform', count: 2 }, need: [{ item: 'wood', count: 1 }] },
    { id: 'campfire', out: { item: 'campfire', count: 1 }, need: [{ item: 'wood', count: 5 }, { item: 'stone', count: 4 }, { item: 'torch', count: 1 }] },
    { id: 'heal_potion', out: { item: 'heal_potion', count: 1 }, need: [{ item: 'mushroom', count: 2 }, { item: 'gel', count: 1 }] },
    { id: 'copper_axe', out: { item: 'copper_axe', count: 1 }, need: [{ item: 'copper_ore', count: 5 }, { item: 'wood', count: 3 }] },
    { id: 'stone_bricks', out: { item: 'stone_bricks', count: 2 }, need: [{ item: 'stone', count: 2 }], station: 'workbench' },
    { id: 'glass', out: { item: 'glass', count: 1 }, need: [{ item: 'sand', count: 2 }], station: 'workbench' },
    { id: 'iron_pickaxe', out: { item: 'iron_pickaxe', count: 1 }, need: [{ item: 'iron_ore', count: 8 }, { item: 'wood', count: 3 }], station: 'workbench' },
    { id: 'iron_axe', out: { item: 'iron_axe', count: 1 }, need: [{ item: 'iron_ore', count: 6 }, { item: 'wood', count: 3 }], station: 'workbench' },
    { id: 'iron_sword', out: { item: 'iron_sword', count: 1 }, need: [{ item: 'iron_ore', count: 7 }, { item: 'wood', count: 2 }], station: 'workbench' },
    { id: 'gold_pickaxe', out: { item: 'gold_pickaxe', count: 1 }, need: [{ item: 'gold_ore', count: 10 }, { item: 'wood', count: 3 }], station: 'workbench' },
    { id: 'gold_sword', out: { item: 'gold_sword', count: 1 }, need: [{ item: 'gold_ore', count: 9 }, { item: 'wood', count: 2 }], station: 'workbench' },
    { id: 'crystal_sword', out: { item: 'crystal_sword', count: 1 }, need: [{ item: 'crystal', count: 8 }, { item: 'gold_ore', count: 4 }], station: 'workbench' }
  ];

  DK.C = {
    TS: 32,                 // размер тайла в мировых пикселях
    W: 420, H: 170,         // размер мира в тайлах
    SEA: 68,                // уровень моря
    DAY_LENGTH: 240,        // секунд в игровых сутках
    REACH: 6.2,             // дальность рук в тайлах
    PLAYER_W: 0.68, PLAYER_H: 1.75,
    GRAVITY: 2100,
    MAX_HP: 100,
    HOTBAR: 10, INV_SIZE: 40,
    SAVE_KEY: 'dikiy_kray_save_v1',
    SETTINGS_KEY: 'dikiy_kray_settings_v1'
  };
  DK.blocks = blocks;
  DK.items = items;
  DK.recipes = recipes;
})();
