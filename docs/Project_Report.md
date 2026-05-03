# DBMS Project Report: Smart-Match Campus Recovery & Verification System

## Abstract
The "Smart-Match Campus Recovery & Verification System" is a robust, web-based database application tailored purely for educational institution environments. Managing lost and found items manually is tedious, prone to human error, and lacks an automated retrieval mapping system. Our proposed architecture acts as an intelligent intermediary that not only logs items into a deeply structured and normalized database but also leverages a proprietary matching algorithm via backend PL/SQL triggers. If a student drops an item, and another student reports finding a similar item inside the same category constraint, the system instantly logs a 'Potential Match'. The frontend, built on HTML/CSS/JS with Express/Node.js serving the backend, offers real-time visualization of lost components. Through rigorous database normalization up to 3NF, the storage optimizes minimal data redundancy, ensuring complete data integrity, scalability, and significantly reducing hardware bottlenecks for modern campus grids.

## 1. Problem Statement
Many universities lack a centralized, digital repository for handling lost and found items. Traditional manual ledgers cause massive delays in returning high-value items (like laptops, IDs, and wallets) to their rightful owners because there is no immediate correlation linking a person reporting a loss to someone reporting a find. This project aims to digitize this physical process by providing a unified DBMS portal that systematically logs each asset, categorizes it strictly, and runs automated database-layer triggers to suggest potential recovery matches instantaneously, eliminating manual searching and verification delays.

## 2. Introduction & Real-World Applications
The Smart-Match Campus Recovery system transitions a classic, flawed analog pipeline into a full-scale DBMS application.
**Real-world Applications:**
- **University Campuses & Schools:** Allows quick reclamation of misplaced assignments, student ID cards, or devices.
- **Corporate Office Parks:** Secures employee property with authenticated logs.
- **Airport / Mall Security:** Can be easily scaled up for massive traffic zones where items are continuously lost and registered by security personnel.

## 3. Hardware & Software Requirements
**Software Requirements:**
- **Database Engine:** MySQL Server 8.0+ (Supporting Triggers, Stored Procedures, and strict foreign key constraints).
- **Backend framework:** Node.js v18+, Express.js framework, CORS, and mysql2 module.
- **Frontend Tools:** HTML5, CSS3 (Flexbox/Grid), Vanilla ES6 JavaScript.
- **IDE:** Visual Studio Code.

**Hardware Requirements:**
- Processor: Minimum Dual-Core CPU (Intel i3 / AMD Ryzen 3 or higher).
- Memory: 4GB RAM minimum (8GB recommended for DB caching).
- Storage: 200MB free disk space for local environment.

## 4. Specific Module Explanation
### A. User Authentication & Reporting Module
Provides the ability for users to be inserted into the system via unique roll numbers. When reporting an item, users must fill out a specific form capturing strict metadata (Title, Category, Status, Location) which routes payload directly to the Express server for insertion.
### B. Item Categorization Management
An independently structured entity (`Categories` table) defining exact types of objects (Electronics, Books, etc.). It acts as a primary verification layer to ensure data uniformity.
### C. Smart-Match Engine (PL/SQL Layer)
When the Express server runs the `INSERT` query for a 'Found' item, an inner DB `TRIGGER` named `Auto_Match_Trigger` is fired dynamically. It cross-references current 'Lost' items sharing the identical category and automatically generates a tuple in the `Potential_Matches` table.

## 5. ER Diagram Blueprint
To draw the Entity-Relationship (ER) Diagram, follow this blueprint exactly:

**Entities and Attributes:**
1. **Users Entity** (Rectangle):
   - `user_id` (Ellipse, Underlined to denote Primary Key)
   - `name` (Ellipse)
   - `roll_no` (Ellipse, Unique)
   - `email` (Ellipse, Unique)
   - `phone` (Ellipse)
   - `created_at` (Ellipse)

2. **Categories Entity** (Rectangle):
   - `cat_id` (Ellipse, Underlined - Primary Key)
   - `cat_name` (Ellipse)
   - `description` (Ellipse)

3. **Items Entity** (Rectangle):
   - `item_id` (Ellipse, Underlined - Primary Key)
   - `title` (Ellipse)
   - `status` (Ellipse)
   - `description` (Ellipse)
   - `date_reported` (Ellipse)
   - `location` (Ellipse)

4. **Potential_Matches Entity** (Rectangle): (Association table often shown as a distinct Relationship/Entity depending on model constraint).
   - `match_id` (Ellipse, Underlined - Primary Key)
   - `match_date` (Ellipse)
   - `status` (Ellipse)

**Relationships and Cardinalities:**
- **User reports Item:** Relationship Diamond titled `Reports`. 
  - `Users` (1) ---> (M) `Items` (A user can report multiple items, but an item is reported by one user).
- **Category classifies Item:** Relationship Diamond titled `Classified By`.
  - `Categories` (1) ---> (M) `Items` (A category holds many items, an item holds one category).
- **Item generates Potential_Match:** Relationship Diamond titled `Matches`.
  - `Items` (M) ---> (M) `Items` (A lost item can match many found items and vice versa. This resolves into the `Potential_Matches` associative entity bridging two `item_id` foreign keys).

## 6. Normalization Deep-Dive (Strictly reaching 3NF)

**First Normal Form (1NF):**
- **Rule:** All columns must be atomic, meaning no multi-valued attributes or repeating groups. 
- **Application:** In our schema, tables like `Users` have individual scalar attributes for `name`, `email`, and `phone`. Instead of putting multiple phone numbers in one row like "123, 456", each row has exactly one atomic value. 

**Second Normal Form (2NF):**
- **Rule:** Must be in 1NF, and all non-key attributes must be fully functionally dependent on the Primary Key, preventing partial dependency.
- **Application:** The `Items` table uses a single, non-composite primary key (`item_id`). Therefore, every non-key attribute like `title`, `date_reported`, and `location` strictly depends on the entire primary key `item_id`, eradicating partial dependencies out of the box.

**Third Normal Form (3NF):**
- **Rule:** Must be in 2NF, and there should be no transitive dependencies (Non-prime attributes must not depend on other non-prime attributes).
- **Application:** Initially, an `Items` table could have included `cat_id` AND `cat_name` AND `category_description` inside it. However, `cat_name` relies transitively on `cat_id`, not the Primary Key `item_id`. To hit strict 3NF, we stripped out the overarching category details into its own independent `Categories` table. The `Items` table now merely holds the `cat_id` as a foreign key. Hence, every attribute strictly depends on `item_id`, the whole `item_id`, and nothing but the `item_id`!
