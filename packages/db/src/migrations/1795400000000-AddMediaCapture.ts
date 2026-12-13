import { MigrationInterface, QueryRunner } from 'typeorm';

/** When a photo / video was taken (read from the file; older files: `make media-capture-dates`). */
export class AddMediaCapture1795400000000 implements MigrationInterface {
  name = 'AddMediaCapture1795400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "media_asset" ADD "captured_at" TIMESTAMP WITH TIME ZONE, ADD "captured_on" date`,
    );
    await queryRunner.query(`CREATE INDEX "ix_media_asset_captured_on" ON "media_asset" ("captured_on")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "ix_media_asset_captured_on"`);
    await queryRunner.query(`ALTER TABLE "media_asset" DROP COLUMN "captured_on", DROP COLUMN "captured_at"`);
  }
}
