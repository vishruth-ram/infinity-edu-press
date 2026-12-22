-- Which mock paper an attempt was: 'main', 'adv1' or 'adv2'. NULL for practice and older mocks.
ALTER TABLE attempts ADD COLUMN exam TEXT;
