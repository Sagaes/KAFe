const DISH_IMAGES = {
    "Цезарь с курицей": "caesar",
    "Греческий": "greek",
    "Салат с тунцом": "tuna",
    "Тёплый салат с говядиной": "warm-beef",
    "Борщ": "borscht",
    "Крем-суп": "cream-soup",
    "Куриный бульон с лапшой": "chicken-soup",
    "Том ям с креветками": "tom-yum",
    "Стейк рибай": "ribeye",
    "Лосось на гриле": "salmon",
    "Куриная грудка с грибами": "chicken-mushroom",
    "Плов": "plov",
    "Бешбармак": "beshbarmak",
    "Бургер классический": "burger",
    "Чизкейк": "cheesecake",
    "Тирамису": "tiramisu",
    "Медовик": "honey-cake",
    "Мороженое": "ice-cream",
    "Кофе": "americano",
    "Американо": "americano",
    "Капучино": "cappuccino",
    "Латте": "latte",
    "Чай": "tea",
    "Лимонад": "lemonade",
    "Свежевыжатый сок": "juice"
};

export function dishImage(name) {
    const file = DISH_IMAGES[name];
    return file ? "/images/" + file + ".webp" : null;
}
