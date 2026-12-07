export enum TeamRole {
    OWNER = 'owner',
    ADMIN = 'admin',
    EDITOR = 'editor',
    VIEWER = 'viewer',
}

export interface TeamMember {
    user: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
    };
    role: TeamRole;
    joinedAt: string;
}

export interface Team {
    id: string;
    name: string;
    /** The project this team works on; absent for a workspace-wide team. */
    projectId?: string;
    owner: {
        id: string;
        email: string;
    };
    members: TeamMember[];
    createdAt: string;
    updatedAt: string;
}

export interface CreateTeamDTO {
    name: string;
    /** The project this team works on; absent for a workspace-wide team. */
    projectId?: string;
}

export interface InviteMemberDTO {
    email: string;
    role: TeamRole;
}
