from django.db import models as m

class Plan(m.Model):
    user = m.CharField(max_length=64, primary_key=True)
    name = m.CharField(max_length=40)
    cue = m.CharField(max_length=80)
    mins = m.PositiveSmallIntegerField(default=10)
    reward = m.CharField(max_length=80, blank=True)
    college = m.CharField(max_length=80, blank=True)
    interests = m.CharField(max_length=120, blank=True)

class Course(m.Model):
    user = m.CharField(max_length=64, db_index=True)
    name = m.CharField(max_length=80)
    exam = m.DateField(null=True, blank=True)
    notes = m.TextField()

class Card(m.Model):
    course = m.ForeignKey(Course, m.CASCADE, related_name="cards")
    prompt = m.TextField()
    answer = m.CharField(max_length=200)
    box = m.PositiveSmallIntegerField(default=0)
    due = m.DateField()

class Group(m.Model):
    code = m.CharField(max_length=12, unique=True)
    name = m.CharField(max_length=40)
    topic = m.CharField(max_length=60, blank=True)
    public = m.BooleanField(default=False)
    board = m.BooleanField(default=True)
    owner = m.CharField(max_length=64, blank=True)
    challenge = m.CharField(max_length=400, blank=True)

class Membership(m.Model):
    group = m.ForeignKey(Group, m.CASCADE, related_name="members")
    user = m.CharField(max_length=64, db_index=True)

    class Meta:
        constraints = [m.UniqueConstraint(fields=["group", "user"], name="one_join")]

class Post(m.Model):
    group = m.ForeignKey(Group, m.CASCADE)
    user = m.CharField(max_length=64)
    text = m.CharField(max_length=600)
    at = m.DateTimeField(auto_now_add=True)

class Report(m.Model):
    post = m.ForeignKey(Post, m.CASCADE)
    user = m.CharField(max_length=64)

class Block(m.Model):
    user = m.CharField(max_length=64)
    blocked = m.CharField(max_length=64)

class Note(m.Model):
    user = m.CharField(max_length=64, db_index=True)
    title = m.CharField(max_length=80)
    text = m.TextField()

class Activity(m.Model):
    user = m.CharField(max_length=64, db_index=True)
    date = m.DateField()
    mins = m.PositiveSmallIntegerField(default=0)
    xp = m.PositiveSmallIntegerField(default=0)

class Chunk(m.Model):
    course = m.ForeignKey(Course, m.CASCADE, related_name="chunks")
    pos = m.PositiveIntegerField()
    topic = m.CharField(max_length=120, blank=True)
    text = m.TextField()
    core = m.BooleanField(default=True)
    done = m.DateField(null=True)
    lesson = m.JSONField(null=True)
