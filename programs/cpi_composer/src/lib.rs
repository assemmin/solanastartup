//! cpi_composer — демонстрация композиции программ Solana через CPI.
//!
//! Инструкция `pay_with_receipt` за ОДНУ транзакцию вызывает 4 чужие программы:
//!   1. System Program            — перевод SOL в казну (transfer)
//!   2. Associated Token Program  — создание ATA плательщика (init_if_needed)
//!   3. SPL Token Program         — mint_to наград, подпись PDA (invoke_signed)
//!   4. SPL Memo Program          — запись чека в логи транзакции
//! Если любой вызов падает — откатывается вся транзакция (атомарность).

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::memo::{build_memo, BuildMemo, Memo};
use anchor_spl::token::{mint_to, Mint, MintTo, Token, TokenAccount};

declare_id!("QxaFiVbEWP1Wcm5gh6nRqsXiYwtnnXTnxr6WuLJjk5D");

pub const CONFIG_SEED: &[u8] = b"config";
pub const MINT_SEED: &[u8] = b"reward_mint";
pub const MAX_MEMO_LEN: usize = 128;

#[program]
pub mod cpi_composer {
    use super::*;

    /// Создаёт конфиг и mint наград. Mint authority = PDA конфига,
    /// поэтому печатать награды может только эта программа.
    pub fn initialize(
        ctx: Context<Initialize>,
        fee_lamports: u64,
        reward_amount: u64,
    ) -> Result<()> {
        let cfg = &mut ctx.accounts.config;
        cfg.authority = ctx.accounts.authority.key();
        cfg.treasury = ctx.accounts.treasury.key();
        cfg.fee_lamports = fee_lamports;
        cfg.reward_amount = reward_amount;
        cfg.bump = ctx.bumps.config;
        Ok(())
    }

    /// Платёж + награда + чек (4 CPI).
    pub fn pay_with_receipt(ctx: Context<PayWithReceipt>, note: String) -> Result<()> {
        require!(note.len() <= MAX_MEMO_LEN, ComposerError::MemoTooLong);

        let cfg = &ctx.accounts.config;

        // CPI #1: System Program — платёж в казну (подписывает пользователь)
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.payer.to_account_info(),
                    to: ctx.accounts.treasury.to_account_info(),
                },
            ),
            cfg.fee_lamports,
        )?;

        // CPI #2 (Associated Token Program) выполнен Anchor-ом
        // через `init_if_needed` на payer_reward_ata.

        // CPI #3: SPL Token — mint наград, подпись PDA через invoke_signed
        let signer_seeds: &[&[&[u8]]] = &[&[CONFIG_SEED, &[cfg.bump]]];
        mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.reward_mint.to_account_info(),
                    to: ctx.accounts.payer_reward_ata.to_account_info(),
                    authority: ctx.accounts.config.to_account_info(),
                },
                signer_seeds,
            ),
            cfg.reward_amount,
        )?;

        // CPI #4: SPL Memo — чек в логах транзакции
        let receipt = format!(
            "receipt payer={} fee={} reward={} note={}",
            ctx.accounts.payer.key(),
            cfg.fee_lamports,
            cfg.reward_amount,
            note
        );
        build_memo(
            CpiContext::new(ctx.accounts.memo_program.to_account_info(), BuildMemo {}),
            receipt.as_bytes(),
        )?;

        emit!(PaymentReceived {
            payer: ctx.accounts.payer.key(),
            fee: cfg.fee_lamports,
            reward: cfg.reward_amount,
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init, payer = authority, space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED], bump
    )]
    pub config: Account<'info, Config>,

    #[account(
        init, payer = authority,
        seeds = [MINT_SEED], bump,
        mint::decimals = 6,
        mint::authority = config,
    )]
    pub reward_mint: Account<'info, Mint>,

    pub treasury: SystemAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PayWithReceipt<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = treasury)]
    pub config: Account<'info, Config>,

    #[account(mut)]
    pub treasury: SystemAccount<'info>,

    #[account(mut, seeds = [MINT_SEED], bump)]
    pub reward_mint: Account<'info, Mint>,

    #[account(
        init_if_needed, payer = payer,
        associated_token::mint = reward_mint,
        associated_token::authority = payer,
    )]
    pub payer_reward_ata: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub memo_program: Program<'info, Memo>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    pub fee_lamports: u64,
    pub reward_amount: u64,
    pub bump: u8,
}

#[event]
pub struct PaymentReceived {
    pub payer: Pubkey,
    pub fee: u64,
    pub reward: u64,
}

#[error_code]
pub enum ComposerError {
    #[msg("Memo is too long (max 128 bytes)")]
    MemoTooLong,
}
