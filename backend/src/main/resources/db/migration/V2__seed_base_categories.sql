-- Seed default base categories managed by ADMIN (user_id IS NULL)

INSERT INTO categories (name, type, color, icon, is_default, user_id) VALUES
    ('Beca / Ayuda', 'INCOME', '#10B981', 'graduation-cap', TRUE, NULL),
    ('Mesada', 'INCOME', '#059669', 'wallet', TRUE, NULL),
    ('Trabajo / Freelance', 'INCOME', '#0EA5E9', 'briefcase', TRUE, NULL),
    ('Otros ingresos', 'INCOME', '#6366F1', 'plus-circle', TRUE, NULL),
    ('Alimentación', 'EXPENSE', '#F59E0B', 'utensils', TRUE, NULL),
    ('Transporte', 'EXPENSE', '#3B82F6', 'bus', TRUE, NULL),
    ('Vivienda / Alquiler', 'EXPENSE', '#8B5CF6', 'home', TRUE, NULL),
    ('Educación / Libros', 'EXPENSE', '#EC4899', 'book-open', TRUE, NULL),
    ('Ocio y Entretenimiento', 'EXPENSE', '#F97316', 'gamepad-2', TRUE, NULL),
    ('Salud', 'EXPENSE', '#EF4444', 'heart-pulse', TRUE, NULL),
    ('Tecnología / Suscripciones', 'EXPENSE', '#14B8A6', 'laptop', TRUE, NULL),
    ('Otros gastos', 'EXPENSE', '#64748B', 'tag', TRUE, NULL);

