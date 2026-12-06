ALTER TABLE payment_transactions
    DROP CONSTRAINT IF EXISTS payment_transactions_tx_type_check;

ALTER TABLE payment_transactions
    ADD CONSTRAINT payment_transactions_tx_type_check
        CHECK (tx_type IN ('RESERVATION_PAYMENT', 'RESERVATION_REFUND', 'HOST_PAYOUT'));
