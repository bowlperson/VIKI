// Household estimates in days. Reference: USDA FoodKeeper (English catalog),
// https://www.foodsafety.gov/keep-food-safe/foodkeeper-app and the cold storage chart.
// Names include common shopping shorthand. These are editable planning defaults,
// not safety guarantees. Use package dates first, especially for dairy.
window.VikiFoods = (() => {
    const presets = {}, opened = {};
    function group(location, category) {
        return (days, names, afterOpening) => {
            for (const name of names.split('|')) {
                presets[name] = {days, category, location};
                if (afterOpening) opened[name] = afterOpening;
            }
        };
    }
    const dairy = group('fridge', 'dairy');
    dairy(7, 'milk|whole milk|organic milk|skim milk|low fat milk|low-fat milk|2% milk|1% milk|fat free milk|chocolate milk|strawberry milk|lactose free milk|lactose-free milk|goat milk|buttermilk', 4);
    dairy(21, 'creamer|creamers|liquid creamer|coffee creamer|coffee creamers|coffee cream|dairy creamer|non dairy creamer|non-dairy creamer|flavored creamer', 7);
    dairy(14, 'sour cream|crema|mexican crema|cottage cheese|cream cheese|mascarpone|ricotta|ricotta cheese', 7);
    dairy(7, 'cream|light cream|yogurt|greek yogurt|plain yogurt|yoghurt|greek yoghurt|skyr|vanilla yogurt|fruit yogurt|drinkable yogurt', 4);
    dairy(7, 'kefir', 2);
    dairy(10, 'heavy cream|whipping cream|heavy whipping cream|double cream', 5);
    dairy(3, 'half and half|half & half|half-and-half|eggnog', 2);
    dairy(21, 'whipped cream|american cheese|processed cheese|cheese slices|sliced cheese|string cheese|cheese sticks', 14);
    dairy(30, 'cheese|hard cheese|cheddar|cheddar cheese|sharp cheddar|swiss cheese|swiss|parmesan|parmesan cheese|gouda|gruyere|provolone|pepper jack|colby jack|monterey jack|pecorino|shredded cheese|shredded cheddar|shredded mozzarella', 21);
    dairy(7, 'soft cheese|blue cheese|brie|goat cheese|feta|feta cheese|queso fresco|fresh mozzarella|mozzarella|mozzarella cheese|paneer|burrata|queso', 4);
    dairy(30, 'butter|salted butter|unsalted butter|margarine|vegan butter');
    group('fridge','dairy alternatives')(7,'oat milk|almond milk|soy milk|cashew milk|rice milk|plant milk|coconut beverage|oatmilk|soymilk|vegan cheese|coconut yogurt',5);
    const eggs = group('fridge','eggs');
    eggs(21,'egg|eggs|large eggs|brown eggs|white eggs');
    eggs(7,'boiled eggs|hard boiled eggs|hard-boiled eggs|liquid eggs|liquid egg whites');
    eggs(2,'egg whites|egg yolks');
    const meat = group('fridge','meat');
    meat(1,'ground beef|hamburger meat|beef mince|ground pork|ground chicken|ground turkey|ground lamb|ground meat|turkey mince|raw sausage|sausage|italian sausage|breakfast sausage|chorizo|bratwurst|burger patties|liver|giblets|pork sausage|turkey sausage');
    meat(2,'chicken|chicken breast|chicken thighs|chicken tenders|chicken wings|whole chicken|chicken legs|chicken drumsticks|drumsticks|turkey|turkey breast|duck|duck breast|quail|cornish hen|raw chicken|boneless chicken|turkey legs|chicken strips');
    meat(3,'beef|steak|ribeye|sirloin|tenderloin|beef roast|roast beef|chuck roast|stew meat|brisket|short ribs|ribs|beef ribs|pork|pork chops|pork ribs|pork loin|pork tenderloin|pork shoulder|pork belly|lamb|lamb chops|veal|goat|venison|ham|deli meat|lunch meat|lunchmeat|cold cuts|deli turkey|deli ham|sliced ham|sliced turkey|bologna|salami|pepperoni|prosciutto|pastrami|smoked sausage');
    meat(7,'bacon|turkey bacon|hot dogs|hotdogs|frankfurters|cooked sausage');
    const fish = group('fridge','seafood');
    fish(1,'fish|salmon|salmon fillet|fresh tuna|tuna steak|tilapia|cod|trout|halibut|mackerel|snapper|catfish|haddock|bass|mahi mahi|shrimp|prawns|scallops|lobster|crab|crab meat|clams|mussels|oysters|squid|calamari|sushi|seafood|smoked salmon');
    const ready = group('fridge','prepared');
    ready(3,'leftovers|cooked rice|cooked pasta|cooked chicken|rotisserie chicken|fried chicken|cooked beef|cooked meat|cooked fish|cooked shrimp|cooked beans|soup|stew|chili|pizza|leftover pizza|lasagna|casserole|potato salad|chicken salad|tuna salad|egg salad|pasta salad|coleslaw|sandwich|burrito|tacos|quiche|mac and cheese|macaroni and cheese|fried rice|mashed potatoes|gravy|takeout|curry|guacamole|pico de gallo|fresh salsa|salad|prepared salad|cut fruit|fruit salad|cut melon');
    ready(5,'hummus|dip|tzatziki|tofu|tempeh|fresh pasta|ravioli|tortellini|pizza dough|pesto|fresh noodles|kimchi|seitan');
    const fruit = group('fridge','produce');
    fruit(2,'raspberries|blackberries|strawberries|berries|sprouts|bean sprouts|alfalfa sprouts|microgreens|fresh herbs|arugula|salad mix|spring mix|mixed greens|bagged salad|baby spinach');
    fruit(4,'blueberries|cherries|grapes|peaches|plums|nectarines|apricots|figs|ripe avocado|asparagus|broccoli|spinach|kale|mushrooms|white mushrooms|portobello mushrooms|fresh peas|snow peas|snap peas|green beans|corn|sweet corn|corn on the cob|okra|eggplant|cilantro|mint|parsley|dill|chives|fresh basil|basil|sage|bok choy|collard greens|swiss chard');
    fruit(7,'lettuce|romaine|romaine lettuce|iceberg lettuce|cauliflower|brussels sprouts|cucumbers|cucumber|zucchini|summer squash|yellow squash|bell peppers|bell pepper|peppers|red pepper|red bell pepper|green bell pepper|sweet peppers|jalapenos|jalapeños|chili peppers|serrano peppers|habanero|green onions|scallions|spring onions|leeks|fennel|rosemary|thyme|oregano|kiwi|kiwifruit|cranberries|pomegranate|grapefruit|melon|cantaloupe|watermelon|honeydew');
    fruit(14,'oranges|mandarins|clementines|tangerines|lemons|limes|carrots|baby carrots|celery|cabbage|red cabbage|radishes|beets|turnips|parsnips|ginger|ginger root');
    fruit(21,'apples|green apples|red apples');
    const fresh = group('cupboard','produce');
    fresh(3,'avocado|avocados|tomatoes|cherry tomatoes|grape tomatoes|roma tomatoes|bananas|pears|mango|mangoes|papaya|pineapple|plantains');
    fresh(14,'potatoes|potato|russet potatoes|red potatoes|sweet potatoes|yams|squash|butternut squash|spaghetti squash|pumpkin|shallots');
    fresh(30,'garlic|garlic cloves|onions|red onions|yellow onions|white onions|sweet onions');
    const bread = group('cupboard','bakery');
    bread(3,'baguette|sourdough|sourdough bread|fresh bread|bagels|muffins|croissants|donuts|doughnuts|cake|pastries|rolls|dinner rolls|naan|pita|pita bread|flatbread|english muffins|brioche|banana bread');
    bread(7,'bread|white bread|wheat bread|whole wheat bread|whole grain bread|sandwich bread|rye bread|buns|hamburger buns|hot dog buns|tortillas|corn tortillas|flour tortillas|wraps');
    const grains = group('cupboard','grains');
    grains(180,'brown rice|oats|rolled oats|steel cut oats|oatmeal|granola|cereal|corn flakes|muesli|grits|bread crumbs|breadcrumbs|panko|rice cakes|instant oatmeal');
    grains(365,'rice|white rice|jasmine rice|basmati rice|wild rice|quinoa|couscous|barley|farro|bulgur|millet|polenta|pasta|spaghetti|fettuccine|macaroni|penne|rigatoni|fusilli|linguine|orzo|noodles|rice noodles|egg noodles|ramen|instant noodles|lasagna noodles|udon|soba|dry pasta|lentils|red lentils|beans|dry beans|black beans|pinto beans|kidney beans|chickpeas|garbanzo beans|split peas');
    const cans = group('cupboard','canned');
    cans(365,'canned beans|canned black beans|canned chickpeas|canned corn|canned peas|canned vegetables|canned tomatoes|diced tomatoes|crushed tomatoes|tomato paste|tomato sauce|tomato puree|marinara|marinara sauce|pasta sauce|spaghetti sauce|canned soup|tomato soup|chicken broth|vegetable broth|beef broth|broth|chicken stock|beef stock|stock|bone broth|canned tuna|tuna|tuna fish|canned salmon|sardines|canned chicken|spam|chili beans|refried beans|baked beans|coconut milk|coconut cream|evaporated milk|condensed milk|canned fruit|canned pineapple|canned peaches|applesauce|olives|pickles|salsa');
    const sauces = group('cupboard','condiments');
    sauces(180,'olive oil|extra virgin olive oil|vegetable oil|canola oil|avocado oil|sesame oil|coconut oil|sunflower oil|oil|cooking spray|peanut butter|almond butter|nut butter|nutella|tahini|ketchup|mustard|dijon mustard|mayonnaise|mayo|bbq sauce|barbecue sauce|hot sauce|sriracha|soy sauce|teriyaki sauce|fish sauce|hoisin sauce|worcestershire sauce|ranch|ranch dressing|salad dressing|vinaigrette|jam|jelly|marmalade|syrup|maple syrup|relish');
    sauces(365,'vinegar|white vinegar|apple cider vinegar|balsamic vinegar|rice vinegar|honey|salt|sea salt|kosher salt|pepper|black pepper|cinnamon|paprika|smoked paprika|turmeric|cumin|coriander|garlic powder|onion powder|chili powder|curry powder|cayenne pepper|red pepper flakes|dried oregano|italian seasoning|bay leaves|nutmeg|cloves|seasoning|bouillon|taco seasoning');
    const baking = group('cupboard','baking');
    baking(180,'flour|all purpose flour|all-purpose flour|bread flour|cake flour|cornmeal|pancake mix|cake mix|brownie mix|baking powder|baking soda|yeast|dry yeast|chocolate chips|shredded coconut');
    baking(365,'sugar|white sugar|brown sugar|powdered sugar|icing sugar|cornstarch|corn starch|cocoa|cocoa powder|vanilla extract|vanilla|gelatin|molasses');
    group('cupboard','snacks')(60,'chips|potato chips|tortilla chips|pretzels|crackers|graham crackers|popcorn|cookies|pop tart|pop-tart|biscuits|chocolate|dark chocolate|candy|granola bars|protein bars|nuts|mixed nuts|peanuts|almonds|cashews|pistachios|walnuts|pecans|sunflower seeds|chia seeds|pumpkin seeds|trail mix|raisins|dried fruit|dates|dried cranberries|beef jerky|jerky|fruit snacks|marshmallows');
    group('cupboard','drinks')(90,'coffee|ground coffee|coffee beans|instant coffee|tea|tea bags|green tea|black tea|hot chocolate|water|bottled water|sparkling water|seltzer|soda|cola|diet soda|energy drinks|sports drinks|beer|wine|protein powder');
    group('fridge','drinks')(7,'juice|orange juice|apple juice|cranberry juice|grape juice|lemonade|iced tea|cold brew|kombucha|smoothie|apple cider|fruit juice|carrot juice|coconut water',3);
    const frozen = group('freezer','frozen');
    frozen(60,'ice cream|ice cream sandwiches|popsicles|sorbet|gelato|frozen yogurt|frozen pizza|frozen meals|frozen dinners|frozen burritos|frozen waffles|frozen pancakes|frozen fries|french fries|fries|tater tots|hash browns|chicken nuggets|frozen chicken nuggets|fish sticks|dumplings|pot stickers|frozen dumplings|frozen lasagna|frozen bread|frozen meatballs|frozen burgers|frozen shrimp|frozen fish|frozen salmon|frozen chicken|frozen chicken breast|frozen beef|frozen ground beef|frozen sausage|frozen bacon|pizza rolls|garlic bread');
    frozen(240,'frozen fruit|frozen berries|frozen blueberries|frozen strawberries|frozen mango|frozen vegetables|frozen veggies|frozen peas|peas|frozen corn|frozen broccoli|frozen spinach|frozen green beans|mixed vegetables|edamame|ice');
    return {presets, opened};
})();
