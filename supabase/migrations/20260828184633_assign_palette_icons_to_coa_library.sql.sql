/*
# Assign Base44 palette icons & colors to all income/expense library accounts

The chart_of_accounts library had no icons or colors set on any income or
expense account, so the category dropdown showed text-only entries with no
visual identity. This migration assigns a fitting lucide-react icon and a
Base44 palette color to every personal income and expense library entry.

## Income accounts
- 4000 Employment Income     → Briefcase,  skyBlue   #52A5CE
- 4100 Self-Employment Income → Briefcase,  softGreen  #AACC96
- 4150 Rental Income         → Building,   brown     #876029
- 4200 Investment Income     → TrendingUp, darkForestGreen #25533F
- 4250 Interest Income       → PiggyBank,  sage      #8BA888
- 4300 Royalties & Affiliates → DollarSign, mutedGold  #C9A961
- 4350 Government Benefits   → Shield,     slate     #7B8A8E
- 4410 Other Miscellaneous Income → Receipt,  lavender  #D3B6D3
- 4999 Uncategorized Income  → Circle,     dustyRose #C08081

## Expense accounts
- 6000 Housing               → Home,       burgundy  #6D1F42
- 6100 Utilities & Bills     → Lightbulb,  yellow    #EFCE7B
- 6200 Food & Drink          → ShoppingCart, peach    #F4BEAE
- 6300 Transportation & Vehicle → Car,       orange    #EF6F3C
- 6400 Insurance             → Shield,     softTeal   #5B9EA6
- 6500 Health                → Heart,      pink      #FF7BAC
- 6600 Family                → Baby,       lightBlue  #B8CEE8
- 6700 Education             → GraduationCap, olive   #AFAB23
- 6800 Shopping              → ShoppingBag, terracotta #E8857A
- 6900 Travel                → Plane,      skyBlue    #52A5CE
- 7000 Meals & Entertainment → Utensils,   plum      #5D3A5D
- 7100 Pets                  → PawPrint,   softGreen  #AACC96
- 7200 Personal Care         → Scissors,   dustyRose  #C08081
- 7300 Giving                → Gift,       sage       #8BA888
- 7400 Personal Taxes        → Scale,      slate      #7B8A8E
- 9200 Depreciation          → TrendingDown, slate   #7B8A8E
- 9210 Amortization          → TrendingDown, slate   #7B8A8E
- 9220 Home Office Expense   → Home,       brown     #876029
- 9999 Uncategorized Expense → Circle,     mutedGold #C9A961

## Security
- No RLS or policy changes. Only data updates to the library table.
*/

UPDATE chart_of_accounts SET default_icon = 'Briefcase',   default_color = '#52A5CE' WHERE account_number = 4000;
UPDATE chart_of_accounts SET default_icon = 'Briefcase',   default_color = '#AACC96' WHERE account_number = 4100;
UPDATE chart_of_accounts SET default_icon = 'Building',    default_color = '#876029' WHERE account_number = 4150;
UPDATE chart_of_accounts SET default_icon = 'TrendingUp',  default_color = '#25533F' WHERE account_number = 4200;
UPDATE chart_of_accounts SET default_icon = 'PiggyBank',  default_color = '#8BA888' WHERE account_number = 4250;
UPDATE chart_of_accounts SET default_icon = 'DollarSign', default_color = '#C9A961' WHERE account_number = 4300;
UPDATE chart_of_accounts SET default_icon = 'Shield',      default_color = '#7B8A8E' WHERE account_number = 4350;
UPDATE chart_of_accounts SET default_icon = 'Receipt',    default_color = '#D3B6D3' WHERE account_number = 4410;
UPDATE chart_of_accounts SET default_icon = 'Circle',     default_color = '#C08081' WHERE account_number = 4999;

UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#6D1F42' WHERE account_number = 6000;
UPDATE chart_of_accounts SET default_icon = 'Lightbulb',    default_color = '#EFCE7B' WHERE account_number = 6100;
UPDATE chart_of_accounts SET default_icon = 'ShoppingCart', default_color = '#F4BEAE' WHERE account_number = 6200;
UPDATE chart_of_accounts SET default_icon = 'Car',          default_color = '#EF6F3C' WHERE account_number = 6300;
UPDATE chart_of_accounts SET default_icon = 'Shield',       default_color = '#5B9EA6' WHERE account_number = 6400;
UPDATE chart_of_accounts SET default_icon = 'Heart',        default_color = '#FF7BAC' WHERE account_number = 6500;
UPDATE chart_of_accounts SET default_icon = 'Baby',         default_color = '#B8CEE8' WHERE account_number = 6600;
UPDATE chart_of_accounts SET default_icon = 'GraduationCap',default_color = '#AFAB23' WHERE account_number = 6700;
UPDATE chart_of_accounts SET default_icon = 'ShoppingBag',  default_color = '#E8857A' WHERE account_number = 6800;
UPDATE chart_of_accounts SET default_icon = 'Plane',        default_color = '#52A5CE' WHERE account_number = 6900;
UPDATE chart_of_accounts SET default_icon = 'Utensils',     default_color = '#5D3A5D' WHERE account_number = 7000;
UPDATE chart_of_accounts SET default_icon = 'PawPrint',     default_color = '#AACC96' WHERE account_number = 7100;
UPDATE chart_of_accounts SET default_icon = 'Scissors',     default_color = '#C08081' WHERE account_number = 7200;
UPDATE chart_of_accounts SET default_icon = 'Gift',          default_color = '#8BA888' WHERE account_number = 7300;
UPDATE chart_of_accounts SET default_icon = 'Scale',        default_color = '#7B8A8E' WHERE account_number = 7400;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#7B8A8E' WHERE account_number = 9200;
UPDATE chart_of_accounts SET default_icon = 'TrendingDown', default_color = '#7B8A8E' WHERE account_number = 9210;
UPDATE chart_of_accounts SET default_icon = 'Home',         default_color = '#876029' WHERE account_number = 9220;
UPDATE chart_of_accounts SET default_icon = 'Circle',       default_color = '#C9A961' WHERE account_number = 9999;
