const request = require('supertest');
const app = require('../../app');
const {
    Idea,
    Note,
    Project,
    Role,
    Task,
    TaskEvent,
    sequelize,
} = require('../../models');
const ideasRepository = require('../../modules/ideas/repository');
const {
    exportUserData,
    importUserData,
} = require('../../services/userDataTransfer');
const { eraseUserAccount } = require('../../services/accountErasureService');
const { createTestUser } = require('../helpers/testUtils');

const MISSING_UID = 'abcdefghijkmnpq';

const login = async (email) => {
    const agent = request.agent(app);
    await agent.post('/api/login').send({ email, password: 'password123' });
    return agent;
};

describe('Ideas', () => {
    let user, agent;

    beforeEach(async () => {
        user = await createTestUser({ email: 'ideas@example.com' });
        agent = await login('ideas@example.com');
    });

    const addIdea = async (fields = {}) =>
        (
            await agent
                .post('/api/idea')
                .send({ title: 'Herb garden', details: 'Basil', ...fields })
        ).body;
    const board = async () => (await agent.get('/api/ideas')).body.ideas;
    const convert = (uid, type) =>
        agent.post(`/api/idea/${uid}/convert`).send({ type });
    const undo = (uid) => agent.post(`/api/idea/${uid}/undo-conversion`);

    it('requires signing in', async () => {
        expect((await request(app).get('/api/ideas')).status).toBe(401);
        expect(
            (await request(app).post('/api/idea').send({ title: 'x' })).status
        ).toBe(401);
    });

    describe('create and list', () => {
        it('puts a new idea in New', async () => {
            const res = await agent
                .post('/api/idea')
                .send({ title: '  Herb garden ', details: 'Basil\nMint ' });

            expect(res.status).toBe(201);
            expect(res.body).toMatchObject({
                title: 'Herb garden',
                details: 'Basil\nMint',
                status: 'new',
            });
            expect(res.body.id).toBeUndefined();
            expect(res.body.user_id).toBeUndefined();
        });

        it('keeps the details empty when there are none', async () => {
            expect((await addIdea({ details: undefined })).details).toBeNull();
        });

        it.each([[undefined], ['   '], [7], [{ a: 1 }]])(
            'rejects the title %p',
            async (title) => {
                const res = await agent.post('/api/idea').send({ title });
                expect(res.status).toBe(400);
                expect(await Idea.count()).toBe(0);
            }
        );

        it('rejects details that are not text', async () => {
            const res = await agent
                .post('/api/idea')
                .send({ title: 'x', details: ['y'] });
            expect(res.status).toBe(400);
        });

        it('lists newest first', async () => {
            await addIdea({ title: 'First' });
            await addIdea({ title: 'Second' });

            expect((await board()).map((i) => i.title)).toEqual([
                'Second',
                'First',
            ]);
        });
    });

    describe('move, edit and delete', () => {
        it.each(['exploring', 'parked', 'new'])(
            'moves an idea to %s',
            async (status) => {
                const idea = await addIdea();
                const res = await agent
                    .patch(`/api/idea/${idea.uid}`)
                    .send({ status });

                expect(res.status).toBe(200);
                expect((await board())[0]).toMatchObject({
                    status,
                    title: 'Herb garden',
                    details: 'Basil',
                });
            }
        );

        it.each([['done'], [''], [null], [3], [['new']]])(
            'rejects the column %p',
            async (status) => {
                const idea = await addIdea();
                const res = await agent
                    .patch(`/api/idea/${idea.uid}`)
                    .send({ status });

                expect(res.status).toBe(400);
                expect((await board())[0].status).toBe('new');
            }
        );

        it('edits the title and details, and nothing else', async () => {
            const idea = await addIdea();
            const res = await agent.patch(`/api/idea/${idea.uid}`).send({
                title: 'Roof garden',
                details: '',
                user_id: 999,
                converted_type: 'task',
            });

            expect(res.body).toMatchObject({
                title: 'Roof garden',
                details: null,
            });
            const row = await Idea.findOne({ where: { uid: idea.uid } });
            expect(row.user_id).toBe(user.id);
            expect(row.converted_type).toBeNull();
        });

        it('rejects an empty title', async () => {
            const idea = await addIdea();
            const res = await agent
                .patch(`/api/idea/${idea.uid}`)
                .send({ title: ' ' });
            expect(res.status).toBe(400);
        });

        it('deletes an idea', async () => {
            const idea = await addIdea();
            expect((await agent.delete(`/api/idea/${idea.uid}`)).status).toBe(
                200
            );
            expect(await Idea.count()).toBe(0);
        });

        it('answers 404 for an unknown idea and 400 for a bad uid', async () => {
            expect(
                (await agent.delete(`/api/idea/${MISSING_UID}`)).status
            ).toBe(404);
            expect((await agent.delete('/api/idea/nope')).status).toBe(400);
        });
    });

    it("keeps another user's ideas out of reach", async () => {
        const idea = await addIdea();
        await createTestUser({ email: 'other@example.com' });
        const other = await login('other@example.com');
        const url = `/api/idea/${idea.uid}`;

        expect((await other.get('/api/ideas')).body.ideas).toEqual([]);
        expect((await other.patch(url).send({ title: 'x' })).status).toBe(404);
        expect((await other.delete(url)).status).toBe(404);
        expect(
            (await other.post(`${url}/convert`).send({ type: 'task' })).status
        ).toBe(404);

        await convert(idea.uid, 'task');
        expect((await other.post(`${url}/undo-conversion`)).status).toBe(404);
        expect(await Task.count()).toBe(1);
    });

    describe('convert', () => {
        it('turns an idea into a project', async () => {
            const idea = await addIdea();
            const res = await convert(idea.uid, 'project');

            expect(res.status).toBe(201);
            const project = await Project.findOne({
                where: { uid: res.body.uid },
            });
            expect(project).toMatchObject({
                name: 'Herb garden',
                description: 'Basil',
                user_id: user.id,
            });
            expect(await board()).toEqual([]);
        });

        it('turns an idea into a task', async () => {
            const idea = await addIdea();
            const res = await convert(idea.uid, 'task');

            expect(res.status).toBe(201);
            const task = await Task.findOne({ where: { uid: res.body.uid } });
            expect(task).toMatchObject({
                name: 'Herb garden',
                note: 'Basil',
                user_id: user.id,
            });
            expect(await board()).toEqual([]);
        });

        it('keeps a title too long for a project name in the description', async () => {
            const title = 'a'.repeat(200);
            const idea = await addIdea({ title });
            const res = await convert(idea.uid, 'project');

            expect(res.status).toBe(201);
            const project = await Project.findOne();
            expect(project.name).toHaveLength(150);
            expect(project.description).toBe(`${title}\n\nBasil`);
        });

        it('rejects any other type', async () => {
            const idea = await addIdea();
            expect((await convert(idea.uid, 'note')).status).toBe(400);
            expect(await board()).toHaveLength(1);
        });

        it('makes one task when it is sent twice at once', async () => {
            const idea = await addIdea();
            const results = await Promise.all([
                convert(idea.uid, 'task'),
                convert(idea.uid, 'task'),
            ]);

            expect(results.map((r) => r.status).sort()).toEqual([201, 404]);
            expect(await Task.count()).toBe(1);
        });

        it('takes a converted idea out of reach of edits and deletes', async () => {
            const idea = await addIdea();
            await convert(idea.uid, 'task');
            const url = `/api/idea/${idea.uid}`;
            expect((await agent.patch(url).send({ title: 'x' })).status).toBe(
                404
            );
            expect((await agent.delete(url)).status).toBe(404);
        });

        it.each([
            ['project', Project],
            ['task', Task],
        ])(
            'leaves the idea and no %s when the last step fails',
            async (type, Model) => {
                const idea = await addIdea();
                jest.spyOn(ideasRepository, 'update').mockRejectedValue(
                    new Error('database went away')
                );

                expect((await convert(idea.uid, type)).status).toBe(500);

                expect(await Model.count()).toBe(0);
                expect(await board()).toEqual([idea]);
            }
        );

        it('leaves the idea when the project cannot be created', async () => {
            const idea = await addIdea();
            jest.spyOn(Project, 'create').mockRejectedValue(
                new Error('database went away')
            );

            expect((await convert(idea.uid, 'project')).status).toBe(500);
            expect(await board()).toEqual([idea]);
        });

        it('does not let a guest make a project', async () => {
            await Role.update(
                { role: 'guest', is_admin: false },
                { where: { user_id: user.id } }
            );
            const idea = await addIdea();

            expect((await convert(idea.uid, 'project')).status).toBe(403);
            expect(await Project.count()).toBe(0);
            expect(await board()).toHaveLength(1);
        });
    });

    describe('undo a conversion', () => {
        it.each([
            ['project', Project],
            ['task', Task],
        ])('removes the %s and restores the idea', async (type, Model) => {
            const idea = await addIdea();
            await agent
                .patch(`/api/idea/${idea.uid}`)
                .send({ status: 'exploring' });
            await convert(idea.uid, type);

            expect((await undo(idea.uid)).status).toBe(200);

            expect(await Model.count()).toBe(0);
            expect(await TaskEvent.count()).toBe(0);
            expect(await board()).toMatchObject([
                {
                    uid: idea.uid,
                    title: 'Herb garden',
                    details: 'Basil',
                    status: 'exploring',
                    created_at: idea.created_at,
                },
            ]);
        });

        it('can be sent twice', async () => {
            const idea = await addIdea();
            await convert(idea.uid, 'task');
            await undo(idea.uid);
            expect((await undo(idea.uid)).status).toBe(200);
            expect(await board()).toHaveLength(1);
        });

        it('restores the idea when the task is already gone', async () => {
            const idea = await addIdea();
            const { body } = await convert(idea.uid, 'task');
            await agent.delete(`/api/task/${body.uid}`);

            expect((await undo(idea.uid)).status).toBe(200);
            expect(await board()).toHaveLength(1);
        });

        it('keeps a task that was edited since', async () => {
            const idea = await addIdea();
            const { body } = await convert(idea.uid, 'task');
            await agent.patch(`/api/task/${body.uid}`).send({ name: 'Edited' });

            expect((await undo(idea.uid)).status).toBe(409);
            expect(await Task.count()).toBe(1);
            expect(await board()).toEqual([]);
        });

        it.each([
            [
                'task',
                (project) =>
                    Task.create({
                        name: 'Buy soil',
                        user_id: user.id,
                        project_id: project.id,
                    }),
            ],
            [
                'note',
                (project) =>
                    Note.create({
                        title: 'Soil',
                        user_id: user.id,
                        project_id: project.id,
                    }),
            ],
        ])('keeps a project that got a %s since', async (_, addTo) => {
            const idea = await addIdea();
            await convert(idea.uid, 'project');
            await addTo(await Project.findOne());

            expect((await undo(idea.uid)).status).toBe(409);
            expect(await Project.count()).toBe(1);
        });

        it('leaves the task and the idea as they were when it fails', async () => {
            const idea = await addIdea();
            await convert(idea.uid, 'task');
            jest.spyOn(Task.prototype, 'destroy').mockRejectedValue(
                new Error('database went away')
            );

            expect((await undo(idea.uid)).status).toBe(500);

            expect(await Task.count()).toBe(1);
            expect(
                (await Idea.findOne({ where: { uid: idea.uid } }))
                    .converted_type
            ).toBe('task');
        });
    });

    describe('backup and account deletion', () => {
        it('carries every idea through a backup, converted ones too', async () => {
            const parked = await addIdea({ title: 'Parked one' });
            await agent
                .patch(`/api/idea/${parked.uid}`)
                .send({ status: 'parked' });
            const converted = await addIdea({ title: 'Converted one' });
            await convert(converted.uid, 'task');

            const backup = JSON.parse(
                JSON.stringify(await exportUserData(user.id))
            );
            await Idea.destroy({ where: { user_id: user.id } });
            const { ideas } = await importUserData(user.id, backup);

            expect(ideas).toEqual({ created: 2, skipped: 0 });
            expect(await board()).toMatchObject([
                {
                    uid: parked.uid,
                    title: 'Parked one',
                    details: 'Basil',
                    status: 'parked',
                    created_at: parked.created_at,
                },
            ]);
            expect((await undo(converted.uid)).status).toBe(200);
            expect(await board()).toHaveLength(2);
        });

        it('imports a backup made before ideas existed', async () => {
            const backup = await exportUserData(user.id);
            delete backup.data.ideas;
            const { ideas } = await importUserData(user.id, backup);
            expect(ideas).toEqual({ created: 0, skipped: 0 });
        });

        it('removes the ideas with the account', async () => {
            const other = await createTestUser({ email: 'other@example.com' });
            await Idea.create({ title: 'Theirs', user_id: other.id });
            await addIdea();

            await eraseUserAccount(other.id);

            expect((await Idea.findAll()).map((i) => i.title)).toEqual([
                'Herb garden',
            ]);
        });
    });

    it('creates the same table from the migration as from the model', async () => {
        const queryInterface = sequelize.getQueryInterface();
        const migration = require('../../migrations/20270101100000-create-ideas');
        const describeTable = async () => ({
            columns: await queryInterface.describeTable('ideas'),
            indexes: (await queryInterface.showIndex('ideas'))
                .map((i) => [i.fields.map((f) => f.attribute), i.unique])
                .sort(),
        });
        const fromModel = await describeTable();

        await migration.down(queryInterface);
        await migration.up(queryInterface, sequelize.constructor);

        expect(await describeTable()).toEqual(fromModel);
    });
});
