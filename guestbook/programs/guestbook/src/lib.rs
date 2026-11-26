use anchor_lang::prelude::*;

declare_id!("7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr");

#[program]
pub mod guestbook {
    use super::*;

    pub fn post(ctx: Context<Post>, text: String) -> Result<()> {
        require!(
            !text.is_empty() && text.len() <= 280,
            GuestError::BadLength
        );
        let m = &mut ctx.accounts.message;
        m.author = ctx.accounts.author.key();
        m.text = text;
        m.time = Clock::get()?.unix_timestamp;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Post<'info> {
    #[account(init, payer = author, space = 8 + 32 + 4 + 280 + 8)]
    pub message: Account<'info, Message>,
    #[account(mut)]
    pub author: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[account]
pub struct Message {
    pub author: Pubkey,
    pub text: String,
    pub time: i64,
}

#[error_code]
pub enum GuestError {
    #[msg("bad length")]
    BadLength,
}
